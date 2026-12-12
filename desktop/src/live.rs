//! Request-scoped state for the three optional conversations.

use crate::agent::{AgentTurn, Speaker, TranscriptLine};

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub enum Phase {
    #[default]
    Start,
    Pending(u64),
    Reply(Vec<String>),
    Interrupted,
    Failed(String),
    Finished,
    Scripted,
}

#[derive(Clone, Default)]
pub struct Conversation {
    lines: Vec<TranscriptLine>,
    phase: Phase,
}

impl Conversation {
    pub fn phase(&self) -> &Phase {
        &self.phase
    }

    pub fn lines(&self) -> &[TranscriptLine] {
        &self.lines
    }

    pub fn request(&mut self, request_id: u64) -> bool {
        if !matches!(
            self.phase,
            Phase::Start | Phase::Failed(_) | Phase::Interrupted
        ) {
            return false;
        }
        self.phase = Phase::Pending(request_id);
        true
    }

    pub fn reply(&mut self, text: &str, request_id: u64) -> bool {
        let text = text.trim();
        if text.is_empty() || !matches!(self.phase, Phase::Reply(_)) {
            return false;
        }
        self.lines.push(TranscriptLine {
            speaker: Speaker::Person,
            text: text.to_owned(),
        });
        self.phase = Phase::Pending(request_id);
        true
    }

    /// FR-016: leaving a pending turn invalidates its ID. A submitted line stays
    /// available for explicit retry, without automatically sending it again.
    pub fn interrupt(&mut self) {
        if matches!(self.phase, Phase::Pending(_)) {
            self.phase = if self.lines.is_empty() {
                Phase::Start
            } else {
                Phase::Interrupted
            };
        }
    }

    pub fn receive(&mut self, request_id: u64, turn: AgentTurn) -> bool {
        if self.phase != Phase::Pending(request_id) {
            return false;
        }
        self.lines.push(TranscriptLine {
            speaker: Speaker::Agent,
            text: turn.message,
        });
        self.phase = if turn.done {
            Phase::Finished
        } else {
            Phase::Reply(turn.options)
        };
        true
    }

    pub fn fail(&mut self, request_id: u64, message: String) -> bool {
        if self.phase != Phase::Pending(request_id) {
            return false;
        }
        self.phase = Phase::Failed(message);
        true
    }

    pub fn can_finish(&self) -> bool {
        matches!(
            self.phase,
            Phase::Reply(_) | Phase::Interrupted | Phase::Failed(_)
        ) && self
            .lines
            .iter()
            .any(|line| line.speaker == Speaker::Person)
    }

    pub fn finish(&mut self) {
        if self.can_finish() {
            self.phase = Phase::Finished;
        }
    }

    pub fn fallback(&mut self) {
        self.phase = Phase::Scripted;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn turn() -> AgentTurn {
        AgentTurn {
            message: "What did you do?".into(),
            options: vec!["Procurement".into(), "Sales".into(), "Other".into()],
            done: false,
        }
    }

    #[test]
    fn only_an_answered_agent_question_can_accept_a_person_reply() {
        let mut conversation = Conversation::default();
        assert!(!conversation.reply("Too early", 1));
        assert!(conversation.request(2));
        conversation.receive(2, turn());
        assert!(!conversation.request(3), "do not rerun an answered turn");
        assert!(conversation.reply("Procurement", 4));
    }

    #[test]
    fn late_response_cannot_replace_current_request() {
        let mut conversation = Conversation::default();
        assert!(conversation.request(2));
        conversation.receive(1, turn());
        assert!(conversation.lines.is_empty());
        assert_eq!(conversation.phase(), &Phase::Pending(2));
        conversation.receive(2, turn());
        assert_eq!(conversation.lines.len(), 1);
        assert_eq!(conversation.phase(), &Phase::Reply(turn().options));
    }

    #[test]
    fn pending_or_failed_reply_cannot_send_twice_and_retry_keeps_transcript() {
        let mut conversation = Conversation::default();
        assert!(conversation.request(0));
        conversation.receive(0, turn());
        assert!(conversation.reply("Procurement", 1));
        assert!(!conversation.reply("Again", 2));
        conversation.fail(1, "Unavailable".into());
        assert!(!conversation.reply("Again", 3));
        assert!(conversation.request(4));
        conversation.receive(4, turn());
        assert_eq!(conversation.lines.len(), 3);
        assert!(conversation.can_finish());
        conversation.finish();
        assert!(!conversation.reply("Again", 5));
    }

    #[test]
    fn scripted_fallback_ignores_an_in_flight_answer() {
        let mut conversation = Conversation::default();
        assert!(conversation.request(1));
        conversation.fallback();
        conversation.receive(1, turn());
        assert!(conversation.lines.is_empty());
        assert_eq!(conversation.phase(), &Phase::Scripted);
    }

    #[test]
    fn finishing_after_a_failed_reply_clears_the_error_gate() {
        let mut conversation = Conversation::default();
        assert!(conversation.request(0));
        conversation.receive(0, turn());
        assert!(conversation.reply("Procurement", 1));
        conversation.fail(1, "Unavailable".into());
        assert!(conversation.can_finish());
        conversation.finish();
        assert_eq!(conversation.phase(), &Phase::Finished);
    }
}
