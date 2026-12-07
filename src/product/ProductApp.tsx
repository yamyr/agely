import { type ComponentType, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";
import { boardLimits } from "./copy";
import "./product.css";
import { type RouteName, type RouteParams, href, resolve } from "./routes";
import { resolveBrowserContext, synchronousBrowserContext } from "./runtime";
import { BoardScreen } from "./screens/BoardScreen";
import { DraftReviewScreen } from "./screens/DraftReviewScreen";
import { EditProfileScreen } from "./screens/EditProfileScreen";
import { PostInterviewScreen } from "./screens/PostInterviewScreen";
import { ProfileThreadScreen } from "./screens/ProfileThreadScreen";
import { type ScreenProps, ServiceStatusList } from "./screens/shared";
import type { BoardContext } from "./usecases/boardContext";

const SCREENS: Record<RouteName, ComponentType<ScreenProps>> = {
  board: BoardScreen,
  post: PostInterviewScreen,
  review: DraftReviewScreen,
  profile: ProfileThreadScreen,
  edit: EditProfileScreen,
};

export function ProductApp() {
  const { t } = useI18n();
  const [ctx, setCtx] = useState<BoardContext | null | undefined>(() => synchronousBrowserContext());

  useEffect(() => {
    if (ctx !== undefined) return;
    let active = true;
    void resolveBrowserContext().then((resolved) => {
      if (active) setCtx(resolved);
    });
    return () => {
      active = false;
    };
  }, [ctx]);

  if (ctx === undefined) {
    return (
      <div className="demo product">
        <div className="demo-stage">
          <h2 tabIndex={-1}>{t("Free message board")}</h2>
          <p className="lead">{t("Opening the board…")}</p>
        </div>
      </div>
    );
  }

  if (ctx !== null) return <BoardShell ctx={ctx} />;

  return (
    <div className="demo product">
      <div className="demo-stage">
        <h2>{t("Browser storage is unavailable")}</h2>
        <p>{t("Agely needs browser storage to keep this stand-in board on your device. Allow site data in your browser settings, then reload this page.")}</p>
        <button type="button" className="primary" onClick={() => window.location.reload()}>{t("Try again")}</button>
      </div>
    </div>
  );
}

function BoardShell({ ctx }: { readonly ctx: BoardContext }) {
  const { t } = useI18n();
  const [hash, setHash] = useState(() => window.location.hash);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const page = resolve(hash);

  useEffect(() => {
    if (hash === window.location.hash && page.href !== hash) {
      window.history.replaceState(null, "", page.href);
      setHash(page.href);
    }
  }, [hash, page]);

  const routeHref = page.href;
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (stage === null) return;

    const previousFocus = document.activeElement;
    const focusHeading = (): boolean => {
      if (document.activeElement !== previousFocus && document.activeElement !== document.body) return true;
      const heading = stage.querySelector<HTMLHeadingElement>('h2[tabindex="-1"]');
      if (heading === null) return false;
      heading.focus();
      return true;
    };
    if (focusHeading()) return;

    const observer = new MutationObserver(() => {
      if (focusHeading()) observer.disconnect();
    });
    observer.observe(stage, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [routeHref]);

  const go = useCallback((name: RouteName, params?: RouteParams) => {
    window.location.hash = href(name, params);
  }, []);

  const Screen = SCREENS[page.name];
  const connected = ctx.ports.board.status.connected;

  return (
    <div className="demo product">
      <p className="notice notice--info product-notice">
        {t("Free public message board — no sign-in required. Profiles are self-declared and visible to everyone.")}
      </p>

      <nav className="product-nav" aria-label={t("Message board")}>
        <a href={href("board")} aria-current={page.name === "board" ? "page" : undefined}>
          {t("All profiles")}
        </a>
        <a href={href("post")} aria-current={page.name === "post" || page.name === "review" ? "page" : undefined}>
          {t("Share your experience")}
        </a>
      </nav>

      <div className="demo-stage" ref={stageRef}>
        <Screen key={page.href} ctx={ctx} params={page.params} route={page.name} go={go} />
      </div>

      <section className="services" aria-labelledby="services-title">
        <h2 id="services-title">{t("What is connected")}</h2>
        <ServiceStatusList ctx={ctx} />
        <h3>{t("What to know before posting")}</h3>
        <ul className="plain-list">
          {boardLimits(t, connected).map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
