// These tests exercise local processes only. No installed Codex binary or credentials are used.
use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::time::Duration;

use super::brief;
use crate::agent::{self, ErrorCode, StatusState, TurnRequest, run, status};

fn with_cli(body: &str, test: impl FnOnce(&Path)) {
    let dir = run::Scratch::new().unwrap();
    let bin = dir.path().join("test-cli");
    fs::write(&bin, format!("#!/bin/sh\n{body}\n")).unwrap();
    fs::set_permissions(&bin, fs::Permissions::from_mode(0o700)).unwrap();
    test(&bin);
}

fn turn(bin: &Path) -> Result<agent::AgentTurn, agent::AgentError> {
    agent::run_turn(
        bin.to_owned(),
        "fixture".into(),
        TurnRequest {
            brief: brief(5),
            transcript: vec![],
        },
    )
}

#[test]
fn scratch_is_private_and_removed_even_after_a_timeout() {
    let scratch = run::Scratch::new().unwrap();
    let path = scratch.path().to_owned();
    let mode = fs::metadata(&path).unwrap().permissions().mode() & 0o777;
    let outcome = run::run(
        Path::new("/bin/sleep"),
        &["5".into()],
        &scratch,
        Duration::from_millis(25),
        run::Diagnostics::Discard,
    );
    assert!(matches!(outcome, Err(run::RunError::Timeout)));
    drop(scratch);
    assert!(!path.exists());
    assert_eq!(
        mode & 0o077,
        0,
        "only the app's user may open the scratch folder"
    );
}

#[test]
fn oversized_output_cannot_be_accepted_as_a_turn_or_probe() {
    // Valid JSON surrounded by excess whitespace must not be trimmed into a usable answer.
    with_cli(
        r#"
        while [ "$#" -gt 0 ] && [ "$1" != "-o" ]; do shift; done
        printf '%65536s' ' ' > "$2"
        echo '{"message":"OK","options":["A","B","C"],"done":false}' >> "$2"
    "#,
        |bin| {
            assert_eq!(turn(bin).unwrap_err().code, ErrorCode::Malformed);
            let failure = agent::probe_models(bin.to_owned(), &["fixture".into()]).unwrap_err();
            assert_eq!(failure.state, StatusState::Error);
        },
    );
}

#[test]
fn successful_exit_with_invalid_output_is_malformed() {
    for body in [
        "exit 0",
        "printf '  ' > out.json",
        r"printf '\377' > out.json",
    ] {
        with_cli(body, |bin| {
            assert_eq!(turn(bin).unwrap_err().code, ErrorCode::Malformed)
        });
    }
}

#[test]
fn a_failed_command_never_displays_private_diagnostics() {
    with_cli("echo 'ERROR private-marker' >&2\nexit 1", |bin| {
        let error = turn(bin).unwrap_err();
        assert_eq!(error.code, ErrorCode::Failed);
        assert!(!error.message.contains("private-marker"));
        let failure = agent::probe_models(bin.to_owned(), &["fixture".into()]).unwrap_err();
        assert!(!failure.detail.contains("private-marker"));
    });
}

#[test]
fn verbose_logs_preserve_status_and_rejection_without_loading_the_whole_file() {
    let dir = run::Scratch::new().unwrap();
    let script = r#"echo 'Logged in using ChatGPT'
        printf '%120000s' ' '
        echo 'model_not_found' >&2"#;
    let Ok(out) = run::run(
        Path::new("/bin/sh"),
        &["-c".into(), script.into()],
        &dir,
        Duration::from_secs(5),
        run::Diagnostics::Capture,
    ) else {
        panic!("local fixture failed");
    };
    let log = run::read_log(&dir).unwrap();
    assert!(status::is_signed_in(out.success(), &log));
    assert!(status::is_model_rejected(&log));
    assert!(log.len() <= 65536);
}

#[test]
fn complete_utf8_answer_at_the_byte_limit_is_preserved() {
    let dir = run::Scratch::new().unwrap();
    let path = dir.path().join("out.json");
    let answer = format!("{}🌐", " ".repeat(65532));
    fs::write(&path, &answer).unwrap();
    assert_eq!(run::read_answer(&path).unwrap(), answer);
    fs::write(&path, format!("{answer} ")).unwrap();
    assert_eq!(run::read_answer(&path).unwrap_err(), "answer too large");
}

#[test]
fn splitting_unicode_in_verbose_logs_does_not_lose_the_error() {
    let dir = run::Scratch::new().unwrap();
    let text = format!(
        "Logged in using ChatGPT\n{}\nmodel_not_found",
        "語".repeat(30000)
    );
    fs::write(dir.path().join("log.txt"), text).unwrap();
    let log = run::read_log(&dir).unwrap();
    assert!(status::is_signed_in(true, &log));
    assert!(status::is_model_rejected(&log));
}

#[test]
fn a_conversation_turn_does_not_persist_unused_diagnostics() {
    with_cli(
        r#"
        echo 'private transcript marker' >&2
        if [ -s log.txt ]; then exit 1; fi
        echo '{"message":"No log","options":["A","B","C"],"done":false}' > out.json
    "#,
        |bin| {
            assert_eq!(turn(bin).unwrap().message, "No log");
        },
    );
}
