//! Live agent via the local Codex CLI — specs/002-live-codex-agent.
//!
//! Call these blocking operations on GPUI's background executor, keeping the UI responsive.

mod locate;
mod output;
mod prompt;
mod run;
mod status;
mod types;

#[cfg(test)]
pub(crate) mod tests;

use std::path::{Path, PathBuf};
use std::sync::Mutex;

pub use types::{
    AgentBrief, AgentError, AgentStatus, AgentTurn, ErrorCode, Locale, Speaker, StatusState,
    TranscriptLine, TurnRequest,
};

#[derive(Clone, Debug)]
struct Ready {
    bin: PathBuf,
    model: String,
}

// A successful check carries everything needed to run a turn. Derive the
// display status from it so a recheck can't leave a different model cached.
type Readiness = Result<Ready, AgentStatus>;

fn display_status(result: &Readiness) -> AgentStatus {
    match result {
        Ok(ready) => status::ready(&ready.model),
        Err(failure) => failure.clone(),
    }
}

#[derive(Default)]
pub struct AgentState {
    readiness: Mutex<Option<Readiness>>,
}

impl AgentState {
    pub fn new() -> Self {
        Self::default()
    }
}

fn env(name: &str) -> Option<String> {
    std::env::var(name).ok()
}

/// Reasoning effort for live turns: low keeps a turn around 10 s. Override with AGELY_CODEX_EFFORT.
fn effort() -> String {
    env("AGELY_CODEX_EFFORT")
        .map(|e| e.trim().to_string())
        .filter(|e| matches!(e.as_str(), "minimal" | "low" | "medium" | "high"))
        .unwrap_or_else(|| "low".into())
}

/// The model from the user's Codex config ($CODEX_HOME or ~/.codex), tried first.
fn user_codex_model() -> Option<String> {
    let home = env("CODEX_HOME")
        .map(PathBuf::from)
        .or_else(|| env("HOME").map(|h| PathBuf::from(h).join(".codex")))?;
    let text = std::fs::read_to_string(home.join("config.toml")).ok()?;
    status::configured_model(&text)
}

fn locate_codex() -> Option<PathBuf> {
    let home = env("HOME").map(PathBuf::from);
    locate::find_codex(
        env("AGELY_CODEX_BIN").as_deref(),
        env("PATH").as_deref(),
        home.as_deref(),
        Path::is_file,
    )
}

/// Locate → sign-in → first model that answers. Blocking; run on the background executor.
fn check(bin: Option<PathBuf>) -> Readiness {
    let bin = bin.ok_or_else(status::not_installed)?;
    let scratch = scratch_for_check()?;
    let exit = run::run(
        &bin,
        &["login".into(), "status".into()],
        &scratch,
        run::LOGIN_TIMEOUT,
        run::Diagnostics::Capture,
    )
    .map_err(|error| match error {
        run::RunError::Timeout => status::error("Codex did not answer"),
        run::RunError::Spawn(e) => status::error(&e),
    })?;
    let log = run::read_log(&scratch).map_err(|_| status::login_status_failed())?;
    if !status::is_signed_in(exit.success(), &log) {
        return Err(if status::reports_signed_out(&log) {
            status::not_signed_in()
        } else {
            status::login_status_failed()
        });
    }

    let candidates = status::candidate_models(
        env("AGELY_CODEX_MODEL").as_deref(),
        user_codex_model().as_deref(),
    );
    probe_models(bin, &candidates)
}

fn scratch_for_check() -> Result<run::Scratch, AgentStatus> {
    run::Scratch::new().map_err(|_| status::error("could not create a temporary folder"))
}

fn probe_models(bin: PathBuf, candidates: &[String]) -> Readiness {
    for model in candidates {
        // A rejected model can still leave a message. Never reuse its output.
        let scratch = scratch_for_check()?;
        let out_file = scratch.path().join("probe.txt");
        let mut args = run::exec_args(scratch.path(), model, &effort());
        args.extend([
            "-o".into(),
            out_file.display().to_string(),
            "Reply with the single word OK.".into(),
        ]);
        let exit = run::run(
            &bin,
            &args,
            &scratch,
            run::PROBE_TIMEOUT,
            run::Diagnostics::Capture,
        )
        .map_err(|error| match error {
            run::RunError::Timeout => status::error("Codex timed out"),
            run::RunError::Spawn(e) => status::error(&e),
        })?;
        let failure = if exit.success() {
            match run::read_answer(&out_file) {
                Ok(_) => {
                    return Ok(Ready {
                        bin,
                        model: model.clone(),
                    });
                }
                Err(reason) => reason,
            }
        } else {
            "Codex could not check this model"
        };
        if !status::is_model_rejected(&run::read_log(&scratch).unwrap_or_default()) {
            return Err(status::error(failure));
        }
    }
    Err(status::model_unavailable(candidates))
}

impl AgentState {
    /// FR-001, FR-003: cached after the first check; `recheck` runs it again.
    pub fn status(&self, recheck: bool) -> Result<AgentStatus, String> {
        self.status_with(recheck, || check(locate_codex()))
    }

    fn status_with(
        &self,
        recheck: bool,
        probe: impl FnOnce() -> Readiness,
    ) -> Result<AgentStatus, String> {
        if !recheck && let Some(cached) = self.readiness.lock().map_err(|e| e.to_string())?.as_ref()
        {
            return Ok(display_status(cached));
        }
        // A CLI check can take minutes. Lock only to publish its complete result.
        let result = probe();
        let status = display_status(&result);
        *self.readiness.lock().map_err(|e| e.to_string())? = Some(result);
        Ok(status)
    }

    /// One live agent turn (FR-008–FR-017).
    pub fn turn(&self, request: TurnRequest) -> Result<AgentTurn, AgentError> {
        let ready = self
            .readiness
            .lock()
            .map_err(|e| AgentError::new(ErrorCode::Failed, e.to_string()))?
            .as_ref()
            .and_then(|result| result.as_ref().ok())
            .cloned()
            .ok_or_else(|| AgentError::new(ErrorCode::NotReady, "The live agent is not ready."))?;
        run_turn(ready.bin, ready.model, request)
    }
}

fn run_turn(bin: PathBuf, model: String, request: TurnRequest) -> Result<AgentTurn, AgentError> {
    let failed = |m: String| AgentError::new(ErrorCode::Failed, m);
    let scratch = run::Scratch::new().map_err(|e| failed(e.to_string()))?;
    let schema = scratch.path().join("schema.json");
    let out_file = scratch.path().join("out.json");
    std::fs::write(&schema, output::schema_json()).map_err(|e| failed(e.to_string()))?;

    let agent_turns = request
        .transcript
        .iter()
        .filter(|l| l.speaker == Speaker::Agent)
        .count() as u32;
    let mut args = run::exec_args(scratch.path(), &model, &effort());
    args.extend([
        "--output-schema".into(),
        schema.display().to_string(),
        "-o".into(),
        out_file.display().to_string(),
        prompt::build_prompt(&request.brief, &request.transcript),
    ]);

    let exit = run::run(
        &bin,
        &args,
        &scratch,
        run::TURN_TIMEOUT,
        run::Diagnostics::Discard,
    )
    .map_err(|error| match error {
        run::RunError::Timeout => {
            AgentError::new(ErrorCode::Timeout, "The agent took longer than 60 seconds.")
        }
        run::RunError::Spawn(e) => failed(e),
    })?;
    if !exit.success() {
        return Err(failed("Codex ended the request without answering.".into()));
    }
    let raw = run::read_answer(&out_file).map_err(output::malformed)?;
    output::parse_turn(&raw, agent_turns, request.brief.max_turns)
}
