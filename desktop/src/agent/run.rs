//! Run the local Codex CLI with a deadline and bounded reads (research R2, R6).

use std::fs;
use std::io::{self, Read, Seek, SeekFrom};
#[cfg(unix)]
use std::os::unix::fs::DirBuilderExt;
use std::path::{Path, PathBuf};
use std::process::{Command, ExitStatus, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

pub const TURN_TIMEOUT: Duration = Duration::from_secs(60);
pub const PROBE_TIMEOUT: Duration = Duration::from_secs(45);
pub const LOGIN_TIMEOUT: Duration = Duration::from_secs(20);

// Even a turn with every allowed character escaped as a JSON surrogate pair
// fits comfortably. Check bytes before decoding, trimming or parsing the answer.
const MAX_ANSWER_BYTES: u64 = 64 * 1024;
const MAX_LOG_BYTES: u64 = 64 * 1024;

pub enum RunError {
    Timeout,
    Spawn(String),
}

/// An empty, private working folder for one call; removed on drop.
pub struct Scratch(PathBuf);

impl Scratch {
    pub fn new() -> std::io::Result<Self> {
        static COUNTER: AtomicU64 = AtomicU64::new(0);
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or_default();
        let dir = std::env::temp_dir().join(format!(
            "agely-agent-{}-{}-{}",
            std::process::id(),
            nanos,
            COUNTER.fetch_add(1, Ordering::Relaxed)
        ));
        let mut builder = fs::DirBuilder::new();
        #[cfg(unix)]
        builder.mode(0o700);
        // Never adopt an existing directory that we would later remove on drop.
        builder.create(&dir)?;
        Ok(Self(dir))
    }

    pub fn path(&self) -> &Path {
        &self.0
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

/// Arguments shared by every `codex exec` call: no user config or rules, no saved session,
/// read-only sandbox in the scratch folder, apps/browser/computer use disabled.
pub fn exec_args(workdir: &Path, model: &str, effort: &str) -> Vec<String> {
    let mut args: Vec<String> = [
        "exec",
        "--ignore-user-config",
        "--ignore-rules",
        "--skip-git-repo-check",
        "--ephemeral",
        "--sandbox",
        "read-only",
        "--disable",
        "apps",
        "--disable",
        "browser_use",
        "--disable",
        "computer_use",
    ]
    .iter()
    .map(|s| s.to_string())
    .collect();
    args.extend([
        "-C".into(),
        workdir.display().to_string(),
        "-m".into(),
        model.into(),
        "-c".into(),
        format!("model_reasoning_effort=\"{effort}\""),
    ]);
    args
}

pub enum Diagnostics {
    Capture,
    Discard,
}

/// Close stdin so the CLI cannot wait on input. Only readiness checks need
/// diagnostics. Conversation turns read the answer file and discard both streams.
pub fn run(
    bin: &Path,
    args: &[String],
    scratch: &Scratch,
    timeout: Duration,
    diagnostics: Diagnostics,
) -> Result<ExitStatus, RunError> {
    let (stdout, stderr) = match diagnostics {
        Diagnostics::Capture => {
            let file = fs::File::create(scratch.path().join("log.txt"))
                .map_err(|e| RunError::Spawn(e.to_string()))?;
            let other = file
                .try_clone()
                .map_err(|e| RunError::Spawn(e.to_string()))?;
            (Stdio::from(file), Stdio::from(other))
        }
        Diagnostics::Discard => (Stdio::null(), Stdio::null()),
    };
    let mut child = Command::new(bin)
        .args(args)
        .current_dir(scratch.path())
        .stdin(Stdio::null())
        .stdout(stdout)
        .stderr(stderr)
        .spawn()
        .map_err(|e| RunError::Spawn(e.to_string()))?;

    let started = Instant::now();
    let error = loop {
        match child.try_wait() {
            Ok(Some(status)) => return Ok(status),
            Ok(None) => {}
            Err(error) => break RunError::Spawn(error.to_string()),
        }
        let remaining = timeout.saturating_sub(started.elapsed());
        if remaining.is_zero() {
            break RunError::Timeout;
        }
        thread::sleep(Duration::from_millis(100).min(remaining));
    };
    // Reap the child before the caller drops its temporary folder.
    let _ = child.kill();
    let _ = child.wait();
    Err(error)
}

/// A CLI answer must be complete. Never parse a truncated prefix, even if it looks valid.
pub fn read_answer(path: &Path) -> Result<String, &'static str> {
    let file = fs::File::open(path).map_err(|_| "missing answer")?;
    let mut bytes = Vec::new();
    file.take(MAX_ANSWER_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| "unreadable answer")?;
    if bytes.len() as u64 > MAX_ANSWER_BYTES {
        return Err("answer too large");
    }
    let answer = String::from_utf8(bytes).map_err(|_| "invalid text")?;
    if answer.trim().is_empty() {
        return Err("empty answer");
    }
    Ok(answer)
}

/// Read diagnostics for classification only. Login status is usually near the
/// start and a model rejection near the end. Neither belongs in the UI.
pub fn read_log(scratch: &Scratch) -> io::Result<String> {
    let mut file = fs::File::open(scratch.path().join("log.txt"))?;
    let size = file.metadata()?.len();
    let mut bytes = Vec::new();
    if size > MAX_LOG_BYTES {
        let half = MAX_LOG_BYTES / 2;
        file.by_ref().take(half - 1).read_to_end(&mut bytes)?;
        bytes.push(b'\n');
        file.seek(SeekFrom::Start(size - half))?;
    }
    file.take(MAX_LOG_BYTES - bytes.len() as u64)
        .read_to_end(&mut bytes)?;
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}
