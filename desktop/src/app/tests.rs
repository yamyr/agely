use gpui::{
    EntityInputHandler, KeyBinding, KeyDownEvent, KeyUpEvent, Keystroke, TestAppContext,
    VisualTestContext,
};

use super::*;

fn ready() -> AgentStatus {
    AgentStatus {
        state: StatusState::Ready,
        model: Some("test-model".into()),
        detail: String::new(),
        fix: None,
    }
}

fn setup(cx: &mut TestAppContext, step: usize) -> (Entity<Agely>, &mut VisualTestContext) {
    cx.update(|cx| {
        crate::input::init(cx);
        cx.bind_keys([
            KeyBinding::new("tab", Tab, None),
            KeyBinding::new("shift-tab", PreviousTab, None),
            KeyBinding::new("escape", DismissLanguages, None),
        ]);
    });
    cx.add_window_view(move |window, cx| {
        let i18n = I18n::new("en").unwrap();
        let seed = i18n.localized_seed().unwrap();
        let mut app = Agely::create(i18n, seed, window, cx);
        if let Some(chapter) = CHAPTER_STEPS.iter().rposition(|start| *start <= step) {
            app.state.jump(chapter);
        }
        app.state.step = step;
        app
    })
}

fn press_key(cx: &mut VisualTestContext, key: &'static str) {
    let keystroke = Keystroke::parse(key).unwrap();
    cx.simulate_event(KeyDownEvent {
        keystroke: keystroke.clone(),
        is_held: false,
        prefer_character_input: false,
    });
    cx.simulate_event(KeyUpEvent { keystroke });
}

fn assert_profile_reply_is_rendered_in_viewport(app: &Entity<Agely>, cx: &mut VisualTestContext) {
    let control = cx
        .debug_bounds("profile-rename")
        .expect("the first profile reply must be rendered");
    let viewport = app.read_with(cx, |app, _| app.scroll.bounds());
    assert!(
        control.left() >= viewport.left()
            && control.right() <= viewport.right()
            && control.top() >= viewport.top()
            && control.bottom() <= viewport.bottom(),
        "rendered reply {control:?} must fit in its viewport {viewport:?}"
    );
}

#[gpui::test]
fn enter_and_space_activate_a_button_once(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 0);
    press_key(cx, "tab");
    app.update_in(cx, |app, window, _| {
        assert!(
            app.language_menu_focus.is_focused(window),
            "first Tab must focus Language"
        )
    });

    press_key(cx, "enter");
    app.read_with(cx, |app, _| assert!(app.languages_open));
    press_key(cx, "enter");
    app.read_with(cx, |app, _| assert!(!app.languages_open));

    press_key(cx, "space");
    app.read_with(cx, |app, _| assert!(app.languages_open));
    press_key(cx, "escape");
    app.read_with(cx, |app, _| assert!(!app.languages_open));
}

#[gpui::test]
fn language_confirmation_keeps_keyboard_actions_inside_the_dialog(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 2);
    let (skill_id, original_name) = app.read_with(cx, |app, _| {
        let skill = &app.state.margaret.competencies[0];
        (skill.id.clone(), skill.label.clone())
    });
    let field_id = format!("skill-{skill_id}");
    app.update_in(cx, |app, window, cx| {
        let field = &app.fields[&field_id];
        let focus = field.read(cx).focus_handle.clone();
        field.update(cx, |field, cx| {
            field.set_value("Unsubmitted profile edit", cx)
        });
        window.focus(&focus, cx);
    });
    // Leave the underlying Save name control focused before opening the dialog.
    press_key(cx, "tab");
    app.update_in(cx, |app, window, cx| {
        app.handle(UiAction::ChooseLanguage("ja".into()), window, cx);
        assert!(app.language_cancel_focus.is_focused(window));
    });

    // The dialog has two controls; a full focus cycle must return to Keep current language.
    press_key(cx, "tab");
    press_key(cx, "tab");
    app.update_in(cx, |app, window, _| {
        assert!(
            app.language_cancel_focus.is_focused(window),
            "two dialog tabs must return to cancel"
        )
    });
    press_key(cx, "enter");
    app.read_with(cx, |app, cx| {
        assert!(app.language_confirmation.is_none());
        assert_eq!(app.i18n.locale(), "en");
        assert_eq!(app.state.step, 2);
        let skill = app
            .state
            .margaret
            .competencies
            .iter()
            .find(|skill| skill.id == skill_id)
            .unwrap();
        assert_eq!(skill.label, original_name);
        assert_eq!(app.field_value(&field_id, cx), "Unsubmitted profile edit");
    });

    press_key(cx, "space");
    app.read_with(cx, |app, _| assert!(app.languages_open));
}

#[gpui::test]
fn tab_reveals_the_first_profile_reply_at_the_minimum_window_size(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 2);
    cx.simulate_resize(gpui::size(px(960.0), px(640.0)));
    cx.run_until_parked();
    app.update_in(cx, |app, window, cx| {
        assert_eq!(window.bounds().size, gpui::size(px(960.0), px(640.0)));
        app.focus_heading(window, cx);
    });
    cx.run_until_parked();

    press_key(cx, "tab");
    assert_profile_reply_is_rendered_in_viewport(&app, cx);
    let focused_offset = app.read_with(cx, |app, _| app.scroll.offset().y);
    press_key(cx, "enter");
    app.read_with(cx, |app, _| {
        assert_eq!(
            app.state.exchanges[0][0].text,
            app.state.seed.profile_replies[0].text
        );
        assert!(
            focused_offset < px(0.0),
            "Tab must reveal the focused reply rather than activate it below the viewport"
        );
    });
}

#[gpui::test]
fn tab_reveals_profile_text_fields_at_the_minimum_window_size(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 2);
    cx.simulate_resize(gpui::size(px(960.0), px(640.0)));
    cx.run_until_parked();
    let field_id = app.read_with(cx, |app, _| {
        format!("skill-{}", app.state.margaret.competencies[0].id)
    });
    app.update_in(cx, |app, window, cx| app.focus_heading(window, cx));
    cx.run_until_parked();

    let tab_count = app.read_with(cx, |app, _| app.state.seed.profile_replies.len() + 3);
    for _ in 0..tab_count {
        press_key(cx, "tab");
    }
    app.update_in(cx, |app, window, cx| {
        assert!(
            app.fields[&field_id]
                .read(cx)
                .focus_handle
                .is_focused(window),
            "Tab must reach the first profile text field"
        );
        assert!(
            app.scroll.offset().y < px(0.0),
            "Tab must reveal the focused text field below the viewport"
        );
    });
}

#[gpui::test]
fn focus_reveal_keeps_visible_controls_and_manual_scrolling_stable(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 2);
    cx.simulate_resize(gpui::size(px(960.0), px(640.0)));
    cx.run_until_parked();
    let handle = app.read_with(cx, |app, _| {
        app.controls.borrow()[app.state.seed.profile_replies[0].id.as_str()]
            .handle
            .clone()
    });
    app.update_in(cx, |_, window, cx| window.focus(&handle, cx));
    cx.run_until_parked();
    let revealed_offset = app.read_with(cx, |app, _| app.scroll.offset());
    assert!(revealed_offset.y < px(0.0));

    app.update_in(cx, |app, window, cx| window.focus(&app.heading_focus, cx));
    cx.run_until_parked();
    app.update_in(cx, |_, window, cx| window.focus(&handle, cx));
    cx.run_until_parked();
    app.read_with(cx, |app, _| {
        assert_eq!(app.scroll.offset(), revealed_offset)
    });

    app.update_in(cx, |app, window, _| {
        app.scroll.set_offset(point(px(0.0), px(0.0)));
        window.refresh();
    });
    cx.run_until_parked();
    app.update_in(cx, |app, window, _| {
        assert!(handle.is_focused(window));
        assert_eq!(app.scroll.offset(), point(px(0.0), px(0.0)));
    });
}

#[gpui::test]
fn focus_reveal_scrolls_sidebar_without_moving_content(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 2);
    cx.simulate_resize(gpui::size(px(960.0), px(640.0)));
    cx.run_until_parked();
    app.update_in(cx, |app, window, cx| {
        let handle = app.controls.borrow()["chapter-6"].handle.clone();
        window.focus(&handle, cx);
    });
    cx.run_until_parked();
    app.read_with(cx, |app, _| {
        assert!(app.sidebar_scroll.offset().y < px(0.0));
        assert_eq!(app.scroll.offset(), point(px(0.0), px(0.0)));
    });
}

#[gpui::test]
fn focus_reveal_scrolls_language_options_without_moving_content(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 0);
    // A narrow viewport makes the language options overflow even with the test font metrics.
    cx.simulate_resize(gpui::size(px(640.0), px(640.0)));
    cx.run_until_parked();
    press_key(cx, "tab");
    press_key(cx, "enter");
    app.update_in(cx, |app, window, cx| {
        let id = format!("locale-{}", app.i18n.locales().last().unwrap().id);
        let handle = app.controls.borrow()[id.as_str()].handle.clone();
        window.focus(&handle, cx);
    });
    cx.run_until_parked();
    app.read_with(cx, |app, _| {
        assert!(app.language_scroll.offset().y < px(0.0));
        assert_eq!(app.scroll.offset(), point(px(0.0), px(0.0)));
        assert_eq!(app.sidebar_scroll.offset(), point(px(0.0), px(0.0)));
    });
    app.update_in(cx, |app, window, cx| {
        window.focus(&app.language_menu_focus, cx)
    });
    cx.run_until_parked();
    app.read_with(cx, |app, _| {
        assert_eq!(app.scroll.offset(), point(px(0.0), px(0.0)))
    });
}

#[gpui::test]
fn focus_reveal_resets_when_a_conditional_control_disappears(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 2);
    cx.simulate_resize(gpui::size(px(960.0), px(640.0)));
    cx.run_until_parked();
    let handle = app.read_with(cx, |app, _| {
        app.controls.borrow()["publish-profile"].handle.clone()
    });
    app.update_in(cx, |_, window, cx| window.focus(&handle, cx));
    cx.run_until_parked();
    app.read_with(cx, |app, _| assert!(app.scroll.offset().y < px(0.0)));

    app.update_in(cx, |app, window, cx| {
        app.handle(UiAction::Domain(Action::PublishProfile), window, cx);
        app.focus_heading(window, cx);
    });
    cx.run_until_parked();
    app.update_in(cx, |app, window, cx| {
        assert!(app.state.margaret.published);
        app.handle(
            UiAction::Domain(Action::EditCompetency {
                id: app.state.margaret.competencies[0].id.clone(),
                label: "Revised skill".into(),
            }),
            window,
            cx,
        );
        window.focus(&handle, cx);
    });
    cx.run_until_parked();
    app.read_with(cx, |app, _| {
        assert!(!app.state.margaret.published);
        assert!(
            app.scroll.offset().y < px(0.0),
            "a restored control must reveal again after losing focus while unrendered"
        );
    });
}

#[gpui::test]
fn focus_reveal_keeps_a_reply_visible_when_its_action_inserts_content_above_it(
    cx: &mut TestAppContext,
) {
    let (app, cx) = setup(cx, 2);
    cx.simulate_resize(gpui::size(px(960.0), px(640.0)));
    cx.run_until_parked();
    let handle = app.read_with(cx, |app, _| {
        app.controls.borrow()[app.state.seed.profile_replies[0].id.as_str()]
            .handle
            .clone()
    });
    app.update_in(cx, |_, window, cx| window.focus(&handle, cx));
    cx.run_until_parked();
    let before = app.read_with(cx, |app, _| app.scroll.offset().y);
    press_key(cx, "enter");
    assert_profile_reply_is_rendered_in_viewport(&app, cx);
    app.update_in(cx, |app, window, _| {
        assert_eq!(app.state.exchanges[0].len(), 2);
        assert!(handle.is_focused(window));
        assert!(
            app.scroll.offset().y < before,
            "inserted transcript cards must not push the focused reply below the viewport"
        );
    });
}

#[gpui::test]
fn selecting_a_confirmed_brief_does_not_invalidate_it(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 5);
    app.update_in(cx, |app, window, cx| {
        app.state.brief.confirmed = true;
        let field = &app.fields["brief-problem"];
        let focus = field.read(cx).focus_handle.clone();
        window.focus(&focus, cx);
    });

    cx.simulate_keystrokes("right shift-right");
    app.read_with(cx, |app, _| assert!(app.state.brief.confirmed));

    cx.simulate_input("new problem");
    app.read_with(cx, |app, cx| {
        assert!(!app.state.brief.confirmed);
        assert_eq!(
            app.state.brief.problem,
            app.field_value("brief-problem", cx)
        );
        assert!(app.state.brief.problem.contains("new problem"));
    });
}

#[gpui::test]
fn selecting_a_sent_proposal_does_not_invalidate_it(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 7);
    app.update_in(cx, |app, window, cx| {
        app.state.proposal.sent = true;
        let field = &app.fields["proposal-price"];
        let focus = field.read(cx).focus_handle.clone();
        window.focus(&focus, cx);
    });

    cx.simulate_keystrokes("right shift-right");
    app.read_with(cx, |app, _| assert!(app.state.proposal.sent));

    cx.simulate_input("9");
    app.read_with(cx, |app, _| assert!(!app.state.proposal.sent));
}

#[gpui::test]
fn back_shows_a_read_only_proposal_after_acceptance_and_release(cx: &mut TestAppContext) {
    for held in [false, true] {
        let (app, cx) = setup(cx, 7);
        let original = app.read_with(cx, |app, _| app.received_proposal_text().unwrap());
        app.update_in(cx, |app, window, cx| {
            app.handle(UiAction::SendProposal, window, cx);
            app.handle(UiAction::Domain(Action::Next), window, cx);
            app.handle(UiAction::Domain(Action::AcceptProposal), window, cx);
            assert!(app.state.session.is_some());
            if held {
                app.handle(UiAction::Domain(Action::Next), window, cx);
                app.handle(UiAction::Domain(Action::MarkSessionHeld), window, cx);
                app.handle(UiAction::Domain(Action::Back), window, cx);
            }
            app.handle(UiAction::Domain(Action::Back), window, cx);
        });
        cx.run_until_parked();
        assert!(cx.debug_bounds("proposal-length-3").is_none());
        assert!(cx.debug_bounds("send-proposal").is_none());
        app.update_in(cx, |app, window, cx| {
            assert_eq!(app.state.step, 7);
            assert!(!app.fields.contains_key("proposal-price"));
            assert!(app.can_advance());
            assert!(app.heading_focus.is_focused(window));
            assert_eq!(app.received_proposal_text().unwrap(), original);
            app.handle(UiAction::Domain(Action::Back), window, cx);
            app.handle(UiAction::Domain(Action::Back), window, cx);
        });
        cx.run_until_parked();
        app.update_in(cx, |app, _, cx| {
            app.fields["brief-problem"]
                .clone()
                .update(cx, |field, cx| field.set_value("A different question", cx));
        });
        cx.run_until_parked();
        app.update_in(cx, |app, window, cx| {
            app.handle(UiAction::ConfirmBrief, window, cx);
            assert_eq!(app.state.brief.problem, "A different question");
            for _ in 0..3 {
                app.handle(UiAction::Domain(Action::Next), window, cx);
            }
        });
        cx.run_until_parked();
        assert!(cx.debug_bounds("accept-proposal").is_none());
        assert!(cx.debug_bounds("decline-proposal").is_none());
        app.read_with(cx, |app, _| {
            assert_eq!(app.state.step, 8);
            assert!(app.can_advance());
            assert_eq!(app.received_proposal_text().unwrap(), original);
            assert_eq!(
                app.state.derive_engine().earnings,
                if held { 150 } else { 0 }
            );
        });
    }
}

#[gpui::test]
fn retired_price_input_cannot_invalidate_a_booked_proposal(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 7);
    let price = app.read_with(cx, |app, _| app.fields["proposal-price"].clone());
    app.update_in(cx, |app, window, cx| {
        app.handle(UiAction::SendProposal, window, cx);
        app.handle(UiAction::Domain(Action::Next), window, cx);
        app.handle(UiAction::Domain(Action::AcceptProposal), window, cx);
        assert!(app.state.session.is_some());
        price.update(cx, |field, cx| field.set_value("", cx));
    });
    cx.run_until_parked();
    app.read_with(cx, |app, _| assert!(app.state.proposal.sent));
}

#[gpui::test]
fn only_current_sent_terms_offer_an_accept_button(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 7);
    app.update_in(cx, |app, window, cx| {
        app.handle(UiAction::SendProposal, window, cx);
        app.handle(UiAction::Domain(Action::Next), window, cx);
    });
    cx.run_until_parked();
    assert!(cx.debug_bounds("accept-proposal").is_some());

    // A sent flag alone cannot make an out-of-range price acceptable.
    app.update_in(cx, |app, _, cx| {
        app.state.proposal.price_per_unit = 1;
        cx.notify();
    });
    cx.run_until_parked();
    assert!(cx.debug_bounds("accept-proposal").is_none());
    assert!(cx.debug_bounds("decline-proposal").is_some());

    app.update_in(cx, |app, _, cx| {
        app.state.proposal.sent = false;
        cx.notify();
    });
    cx.run_until_parked();
    assert!(cx.debug_bounds("accept-proposal").is_none());
    assert!(cx.debug_bounds("decline-proposal").is_none());
    assert!(cx.debug_bounds("back").is_some());
}

#[gpui::test]
fn changing_the_experts_price_requires_a_new_offer_before_acceptance(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 7);
    app.update_in(cx, |app, window, cx| {
        app.handle(UiAction::SendProposal, window, cx);
        assert!(app.state.proposal.sent);
        for _ in 0..4 {
            app.handle(UiAction::Domain(Action::Back), window, cx);
        }
    });
    cx.run_until_parked();
    app.update_in(cx, |app, window, cx| {
        app.fields["price-min"]
            .clone()
            .update(cx, |field, cx| field.set_value("80", cx));
        app.handle(UiAction::SavePrice, window, cx);
        app.handle(UiAction::Domain(Action::ConfirmPrice), window, cx);
        for _ in 0..4 {
            app.handle(UiAction::Domain(Action::Next), window, cx);
        }
    });
    cx.run_until_parked();
    app.read_with(cx, |app, _| {
        assert_eq!(app.state.step, 7);
        assert!(!app.can_advance());
        assert!(app.state.session.is_none());
    });
    assert!(cx.debug_bounds("send-proposal").is_some());
}

#[gpui::test]
fn budget_edits_survive_back_and_next_without_confirming(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 5);
    app.update_in(cx, |app, _, cx| {
        app.state.shown[1] = app.state.conversation_turns(1).len();
        for (id, value) in [("budget-min", "70"), ("budget-max", "95")] {
            app.fields[id]
                .clone()
                .update(cx, |field, cx| field.set_value(value, cx));
        }
    });
    cx.run_until_parked();

    app.update_in(cx, |app, window, cx| {
        app.handle(UiAction::Domain(Action::Back), window, cx);
        assert_eq!(app.state.step, 4);
        app.handle(UiAction::Domain(Action::Next), window, cx);
        assert_eq!(app.state.step, 5);
    });
    cx.run_until_parked();

    app.read_with(cx, |app, cx| {
        assert_eq!(
            app.state.brief.budget,
            crate::model::PriceRange { min: 70, max: 95 }
        );
        assert_eq!(app.field_value("budget-min", cx), "70");
        assert_eq!(app.field_value("budget-max", cx), "95");
        assert!(!app.state.brief.confirmed);
    });
}

#[gpui::test]
fn proposal_price_edits_survive_back_and_next_without_sending(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 7);
    app.update_in(cx, |app, _, cx| {
        app.fields["proposal-price"]
            .clone()
            .update(cx, |field, cx| field.set_value("80", cx));
    });
    cx.run_until_parked();

    app.update_in(cx, |app, window, cx| {
        app.handle(UiAction::Domain(Action::Back), window, cx);
        assert_eq!(app.state.step, 6);
        app.handle(UiAction::Domain(Action::Next), window, cx);
        assert_eq!(app.state.step, 7);
    });
    cx.run_until_parked();

    app.read_with(cx, |app, cx| {
        assert_eq!(app.state.proposal.price_per_unit, 80);
        assert_eq!(app.field_value("proposal-price", cx), "80");
        assert!(!app.state.proposal.sent);
    });
}

#[gpui::test]
fn chapter_replay_preserves_scripted_conversations_when_going_back(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 0);
    app.update_in(cx, |app, window, cx| {
        app.status = Some(ready());
        app.handle(UiAction::Domain(Action::JumpTo { chapter: 1 }), window, cx);
        app.handle(UiAction::Domain(Action::Back), window, cx);
        app.handle(UiAction::Domain(Action::Back), window, cx);
        assert_eq!(app.state.step, 1);
        assert_eq!(app.state.shown[0], app.state.conversation_turns(0).len());
        assert!(!app.is_live(0));
        assert!(app.can_advance());
    });
}

#[cfg(unix)]
#[gpui::test]
fn queued_agent_turn_cannot_reopen_a_conversation_after_back(cx: &mut TestAppContext) {
    crate::agent::tests::with_offline_agent(|agent, status| {
        let (app, cx) = setup(cx, 1);
        app.update_in(cx, |app, window, cx| {
            app.status = Some(status);
            app.agent = Arc::new(agent);
            app.handle(UiAction::StartLive(0), window, cx);
            assert_eq!(app.live[0].phase(), &Phase::Pending(1));
            // Navigate before GPUI can deliver the background task's answer.
            app.handle(UiAction::Domain(Action::Back), window, cx);
            app.handle(UiAction::Domain(Action::Next), window, cx);
        });
        cx.run_until_parked();
        assert!(cx.debug_bounds("start-live-conversation").is_some());
        app.update_in(cx, |app, window, cx| {
            assert!(app.live[0].lines().is_empty());
            app.handle(UiAction::StartLive(0), window, cx);
            assert_eq!(app.live[0].phase(), &Phase::Pending(2));
        });
        cx.run_until_parked();
        app.read_with(cx, |app, _| {
            assert_eq!(app.live[0].lines().len(), 1);
            assert_eq!(app.live[0].lines()[0].text, "A fresh answer");
            assert!(!app.can_advance());
        });
    });
}

#[gpui::test]
fn back_discards_the_pending_opening_even_after_reentry(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 1);
    app.update_in(cx, |app, window, cx| {
        app.status = Some(ready());
        assert!(app.live[0].request(11));
        app.handle(UiAction::Domain(Action::Back), window, cx);
        app.handle(UiAction::Domain(Action::Next), window, cx);
        assert!(app.live[0].request(12));
        app.live[0].fail(11, "Stale failure".into());
        app.live[0].receive(11, live_answer(true));
        assert!(app.live[0].lines().is_empty());
        assert!(!app.can_advance());
        app.live[0].receive(12, live_answer(false));
        assert_eq!(app.live[0].lines().len(), 1);
        assert_eq!(app.advance_hint(), "Waiting for Margaret to answer");
    });
}

fn live_answer(done: bool) -> crate::agent::AgentTurn {
    crate::agent::AgentTurn {
        message: "What did you do?".into(),
        options: vec!["Procurement".into(), "Sales".into(), "Other".into()],
        done,
    }
}

#[gpui::test]
fn interrupted_reply_can_be_retried_without_resending_the_line(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 1);
    app.update_in(cx, |app, window, cx| {
        app.status = Some(ready());
        assert!(app.live[0].request(1));
        app.live[0].receive(1, live_answer(false));
        assert!(app.live[0].reply("Procurement", 2));
        app.handle(UiAction::Domain(Action::Back), window, cx);
        app.live[0].receive(2, live_answer(true));
        app.handle(UiAction::Domain(Action::Next), window, cx);
        assert_eq!(app.live[0].lines().len(), 2);
        assert!(!app.can_advance());
        assert!(app.live[0].can_finish());
        assert_eq!(app.advance_hint(), "Try again");
        assert!(!app.live[0].reply("Duplicate", 3));
    });
    cx.run_until_parked();
    assert!(cx.debug_bounds("retry-live-conversation").is_some());
    assert!(cx.debug_bounds("live-scripted-fallback").is_some());
    assert!(cx.debug_bounds("send-live-reply").is_none());
    app.update_in(cx, |app, window, cx| {
        assert!(app.live[0].request(4));
        app.live[0].receive(4, live_answer(true));
        assert!(app.can_advance());
        app.handle(UiAction::Domain(Action::Back), window, cx);
        app.handle(UiAction::Domain(Action::Next), window, cx);
        assert_eq!(app.live[0].lines().len(), 3);
        assert!(app.can_advance());
    });
}

#[gpui::test]
fn finishing_a_failed_live_reply_unblocks_next(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 1);
    app.update_in(cx, |app, window, cx| {
        app.status = Some(ready());
        assert!(app.live[0].request(0));
        app.live[0].receive(0, live_answer(false));
        assert!(app.live[0].reply("Procurement", 1));
        app.live[0].fail(1, "Unavailable".into());
        assert!(!app.can_advance());
        app.handle(UiAction::FinishLive(0), window, cx);
        assert!(app.can_advance());
        app.handle(UiAction::Domain(Action::Next), window, cx);
        assert_eq!(app.state.step, 2);
    });
}

#[gpui::test]
fn native_composition_replaces_marked_text_and_commits_unicode(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 5);
    app.update_in(cx, |app, window, cx| {
        let field = app.fields["brief-problem"].clone();
        field.update(cx, |input, cx| {
            input.set_value("A🧭B", cx);
            input.replace_and_mark_text_in_range(Some(1..3), "に", Some(1..1), window, cx);
            assert_eq!(input.value(), "AにB");
            assert_eq!(input.marked_text_range(window, cx), Some(1..2));
            assert_eq!(
                input.selected_text_range(false, window, cx).unwrap().range,
                2..2
            );

            input.replace_and_mark_text_in_range(None, "日本🧭", Some(4..4), window, cx);
            assert_eq!(input.value(), "A日本🧭B");
            assert_eq!(input.marked_text_range(window, cx), Some(1..5));
            assert_eq!(
                input.selected_text_range(false, window, cx).unwrap().range,
                5..5
            );
            let mut actual_range = None;
            assert_eq!(
                input
                    .text_for_range(1..5, &mut actual_range, window, cx)
                    .as_deref(),
                Some("日本🧭")
            );
            assert_eq!(actual_range, Some(1..5));

            input.replace_text_in_range(None, "日本語🧭", window, cx);
            assert_eq!(input.value(), "A日本語🧭B");
            assert_eq!(input.marked_text_range(window, cx), None);
            assert_eq!(
                input.selected_text_range(false, window, cx).unwrap().range,
                6..6
            );
            assert_eq!(input.text_length_utf16(window, cx), Some(7));
        });
    });
    app.read_with(cx, |app, _| {
        assert_eq!(app.state.brief.problem, "A日本語🧭B")
    });
}

#[gpui::test]
fn unmarking_native_composition_preserves_text_and_utf16_selection(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 5);
    app.update_in(cx, |app, window, cx| {
        let field = app.fields["brief-problem"].clone();
        field.update(cx, |input, cx| {
            input.set_value("前🧭後", cx);
            input.replace_and_mark_text_in_range(Some(1..3), "かな🧭", Some(1..2), window, cx);
            assert_eq!(input.value(), "前かな🧭後");
            assert_eq!(input.marked_text_range(window, cx), Some(1..5));
            assert_eq!(
                input.selected_text_range(false, window, cx).unwrap().range,
                2..3
            );

            input.unmark_text(window, cx);
            assert_eq!(input.value(), "前かな🧭後");
            assert_eq!(input.marked_text_range(window, cx), None);
            assert_eq!(
                input.selected_text_range(false, window, cx).unwrap().range,
                2..3
            );
            input.replace_text_in_range(None, "名", window, cx);
            assert_eq!(input.value(), "前か名🧭後");
            assert_eq!(
                input.selected_text_range(false, window, cx).unwrap().range,
                3..3
            );
        });
    });
    app.read_with(cx, |app, _| {
        assert_eq!(app.state.brief.problem, "前か名🧭後")
    });
}

#[gpui::test]
fn brief_input_composition_keeps_utf16_selection_and_survives_navigation(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 5);
    let field = app.read_with(cx, |app, _| app.fields["brief-problem"].clone());
    app.update_in(cx, |_, window, cx| {
        let focus = field.read(cx).focus_handle.clone();
        window.focus(&focus, cx);
        field.update(cx, |input, cx| {
            input.set_value("前後", cx);
            input.replace_and_mark_text_in_range(Some(1..1), "に\r\n🧭", Some(3..5), window, cx);
            assert_eq!(input.value(), "前に  🧭後");
            assert_eq!(input.marked_text_range(window, cx), Some(1..6));
            assert_eq!(
                input.selected_text_range(false, window, cx).unwrap().range,
                4..6
            );
        });
    });
    cx.run_until_parked();
    app.update_in(cx, |app, window, cx| {
        field.update(cx, |input, cx| {
            input.replace_text_in_range(None, "日本\r\n🧭", window, cx);
            assert_eq!(input.marked_text_range(window, cx), None);
            assert_eq!(
                input.selected_text_range(false, window, cx).unwrap().range,
                7..7
            );
        });
        app.handle(UiAction::ConfirmBrief, window, cx);
        app.handle(UiAction::Domain(Action::Next), window, cx);
        assert_eq!(app.state.step, 6);
        app.handle(UiAction::Domain(Action::Back), window, cx);
    });
    cx.run_until_parked();
    app.read_with(cx, |app, cx| {
        assert!(app.state.brief.confirmed);
        assert_eq!(app.state.brief.problem, "前日本  🧭後");
        assert_eq!(
            app.field_value("brief-problem", cx),
            app.state.brief.problem
        );
    });
}

#[gpui::test]
fn brief_input_replacement_reaches_the_accepted_session_as_one_line(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 5);
    app.update_in(cx, |app, window, cx| {
        app.handle(UiAction::ConfirmBrief, window, cx);
        assert!(app.state.brief.confirmed);
        app.fields["brief-problem"].clone().update(cx, |input, cx| {
            input.set_value("調達\r\n🧭\n再確認", cx);
            assert_eq!(input.value(), "調達  🧭 再確認");
        });
    });
    cx.run_until_parked();
    app.update_in(cx, |app, window, cx| {
        assert!(!app.state.brief.confirmed);
        assert_eq!(app.state.brief.problem, "調達  🧭 再確認");
        app.handle(UiAction::ConfirmBrief, window, cx);
        app.handle(UiAction::Domain(Action::Next), window, cx);
        app.handle(UiAction::Domain(Action::Next), window, cx);
    });
    cx.run_until_parked();
    app.update_in(cx, |app, window, cx| {
        app.handle(UiAction::SendProposal, window, cx);
        app.handle(UiAction::Domain(Action::Next), window, cx);
        app.handle(UiAction::Domain(Action::AcceptProposal), window, cx);
        assert_eq!(
            app.state.session.as_ref().unwrap().problem,
            "調達  🧭 再確認"
        );
    });
}

fn match_lin(app: &Entity<Agely>, cx: &mut VisualTestContext) {
    app.update_in(cx, |app, window, cx| {
        for _ in 5..app.state.step {
            app.handle(UiAction::Domain(Action::Back), window, cx);
        }
    });
    cx.run_until_parked();
    app.update_in(cx, |app, _, cx| {
        for (key, value) in [("budget-max", "160"), ("budget-min", "120")] {
            app.fields[key]
                .clone()
                .update(cx, |input, cx| input.set_value(value, cx));
        }
    });
    cx.run_until_parked();
    app.update_in(cx, |app, window, cx| {
        app.handle(UiAction::ConfirmBrief, window, cx);
        app.handle(UiAction::Domain(Action::Next), window, cx);
        assert_eq!(app.state.step, 6);
        assert_eq!(app.screen_title(), "Agely matched Dev with Lin Zhao");
        let crate::model::MatchResult::Match { expert, .. } = app.state.current_match() else {
            panic!("expected a match");
        };
        let expected = if app.state.session.is_some() {
            "Your booking with Margaret is unchanged."
        } else {
            "Go back to edit the brief, or choose “Book & pay” to restart with the sample data."
        };
        assert_eq!(
            app.match_booking_guidance(&expert).as_deref(),
            Some(expected)
        );
    });
    cx.run_until_parked();
}

#[gpui::test]
fn another_match_guides_keyboard_users_back_to_the_sample_booking(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 6);
    cx.simulate_resize(gpui::size(px(960.0), px(640.0)));
    match_lin(&app, cx);
    app.update_in(cx, |app, window, cx| {
        assert_eq!(
            app.advance_hint(),
            "Only Margaret takes bookings in this demo."
        );
        app.handle(UiAction::Domain(Action::Next), window, cx);
        assert_eq!(app.state.step, 6);
        let replay = app.controls.borrow()["chapter-4"].handle.clone();
        window.focus(&replay, cx);
    });
    cx.run_until_parked();
    press_key(cx, "enter");
    cx.run_until_parked();
    app.update_in(cx, |app, window, _| {
        assert_eq!(app.state.step, 7);
        assert!(app.heading_focus.is_focused(window));
        assert!(app.state.session.is_none());
    });
    assert!(cx.debug_bounds("send-proposal").is_some());
}

#[gpui::test]
fn another_match_cannot_open_a_stale_offer_editor(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 6);
    match_lin(&app, cx);
    app.update_in(cx, |app, _, cx| {
        // Rendering must be safe even if navigation had already reached the proposal.
        app.state.step = 7;
        cx.notify();
    });
    cx.run_until_parked();
    assert!(cx.debug_bounds("send-proposal").is_none());
    assert!(cx.debug_bounds("proposal-length-3").is_none());
    app.read_with(cx, |app, _| {
        assert!(!app.fields.contains_key("proposal-price"));
        assert_eq!(
            app.screen_title(),
            "Only Margaret takes bookings in this demo."
        );
    });
}

#[gpui::test]
fn another_match_preserves_the_existing_booking_receipt(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 7);
    let original = app.update_in(cx, |app, window, cx| {
        app.handle(UiAction::SendProposal, window, cx);
        app.handle(UiAction::Domain(Action::Next), window, cx);
        app.handle(UiAction::Domain(Action::AcceptProposal), window, cx);
        app.state.session.clone().unwrap()
    });
    match_lin(&app, cx);
    app.update_in(cx, |app, window, cx| {
        assert!(app.can_advance());
        app.handle(UiAction::Domain(Action::Next), window, cx);
        assert_eq!(app.state.step, 7);
        assert_eq!(app.state.session.as_ref(), Some(&original));
    });
    cx.run_until_parked();
    assert!(cx.debug_bounds("send-proposal").is_none());
    assert!(cx.debug_bounds("proposal-length-3").is_none());
}

#[gpui::test]
fn a_price_gap_keeps_the_no_match_explanation(cx: &mut TestAppContext) {
    let (app, cx) = setup(cx, 6);
    app.update_in(cx, |app, _, cx| {
        app.state.brief.budget = crate::model::PriceRange { min: 1, max: 2 };
        cx.notify();
    });
    cx.run_until_parked();
    app.read_with(cx, |app, _| {
        assert_eq!(app.screen_title(), "No match yet");
        assert_eq!(app.advance_hint(), "There is no match to continue with.");
        assert!(!app.can_advance());
    });
}
