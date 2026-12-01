import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  api,
  type Content,
  type Project,
  type ResumeSectionId,
} from "./types";
import Icon from "./Icon";
import {
  buildResumeView,
  experienceKind,
  resumeMarkdown,
} from "./resume-export";
const Room = lazy(() => import("./Room"));
const chapters = [
  ["hello", "初次见面", "THE STUDIO"],
  ["toolbox", "技能", "CORE SKILLS"],
  ["work", "项目", "SELECTED WORK"],
  ["story", "经历", "THE JOURNEY"],
  ["contact", "保持联系", "SAY HELLO"],
];
function readInitialContent(): Content | null {
  const el = document.getElementById("initial-content");
  if (!el?.textContent) return null;
  try {
    return JSON.parse(el.textContent) as Content;
  } catch {
    return null;
  }
}
function projectFromHash(projects: Project[], hash = location.hash) {
  if (!hash.startsWith("#project-")) return null;
  try {
    const id = decodeURIComponent(hash.slice(9));
    return projects.find((item) => item.id === id) || null;
  } catch {
    return null;
  }
}
function Chapter({
  id,
  className,
  sectionRef,
  children,
}: {
  id: string;
  className: string;
  sectionRef: (element: HTMLElement | null) => void;
  children: ReactNode;
}) {
  return (
    <section id={id} className={className} ref={sectionRef}>
      <div className="chapter-panel">{children}</div>
    </section>
  );
}
function ProjectArt({ project }: { project: Project }) {
  const coverText =
    project.coverText ||
    (project.color === "sage"
      ? "N."
      : project.color === "blue"
        ? "Make room\nfor focus."
        : "Notes from\nthe everyday.");
  return (
    <div className={`project-art ${project.color}`} aria-hidden="true">
      <div className="art-grid" />
      <div className="art-window">
        <div className="art-chrome">
          <i />
          <i />
          <i />
          <small>{project.category || "PROJECT"}</small>
        </div>
        <div className="art-body">
          <span>{coverText}</span>
          <div className="art-lines">
            <i />
            <i />
            <i />
          </div>
          <b>{project.year}</b>
        </div>
      </div>
      <span className="art-index">
        {project.color === "sage"
          ? "DIGITAL SPACES"
          : project.color === "blue"
            ? "LESS, BUT BETTER"
            : "COLLECT MOMENTS"}
      </span>
    </div>
  );
}
function ProjectDialog({
  project,
  onClose,
}: {
  project: Project;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    d.showModal();
    const close = () => {
      if (!d.open) onClose();
    };
    d.addEventListener("close", close);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      d.removeEventListener("close", close);
      d.close();
      document.body.style.overflow = old;
      previous?.focus();
    };
  }, [onClose]);
  return (
    <dialog
      className="project-dialog"
      ref={ref}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button
        className="dialog-close icon-btn"
        onClick={onClose}
        aria-label="关闭项目详情"
      >
        <Icon name="close" size={20} />
      </button>
      <ProjectArt project={project} />
      <div className="dialog-content">
        {project.coverUrl && (
          <img
            className="dialog-content-image"
            src={project.coverUrl}
            alt={`${project.title}项目内容图`}
            loading="lazy"
          />
        )}
        <div className="eyebrow">
          {project.category} · {project.year}
        </div>
        <h2>{project.title}</h2>
        <p>{project.description}</p>
        <div className="project-facts">
          <div>
            <small>我的角色</small>
            <p>{project.role}</p>
          </div>
          <div>
            <small>技术与工具</small>
            <p>{project.stack}</p>
          </div>
        </div>
        <h3>项目思考与成果</h3>
        <p>{project.result}</p>
        {project.link && (
          <a
            className="solid-button"
            href={project.link}
            target="_blank"
            rel="noreferrer"
          >
            访问项目
          </a>
        )}
      </div>
    </dialog>
  );
}
function Resume({ content }: { content: Content }) {
  const { profile: p } = content;
  const view = buildResumeView(content);
  const exportRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      const menu = exportRef.current;
      if (menu && !menu.contains(event.target as Node)) menu.open = false;
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);
  const closeExport = () => {
    if (exportRef.current) {
      exportRef.current.open = false;
      exportRef.current.querySelector("summary")?.focus();
    }
  };
  const downloadMarkdown = () => {
    const blob = new Blob([resumeMarkdown(content, window.location.href)], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${p.name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_") || "简历"}-简历.md`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    closeExport();
  };
  const renderSection = (id: ResumeSectionId) => {
    switch (id) {
      case "summary":
        return (
          <section className="resume-section" key={id}>
            <h2>个人简介</h2>
            <p className="resume-multiline">{view.summary}</p>
          </section>
        );
      case "skills":
        return (
          <section className="resume-section" key={id}>
            <h2>核心技能</h2>
            <div className="resume-skills">
              {view.skills.map((x) => (
                <p key={x.id}>
                  <strong>{x.title}</strong> — {x.items}
                </p>
              ))}
            </div>
          </section>
        );
      case "experiences":
        return (
          <section className="resume-section" key={id}>
            <h2>工作经历</h2>
            {view.workExperiences.map((x) => (
              <article key={x.id}>
                <h3>
                  {x.company} · {x.position}
                  {x.period && <small>{x.period}</small>}
                </h3>
                {x.summary && <p className="resume-multiline">{x.summary}</p>}
              </article>
            ))}
          </section>
        );
      case "projects":
        return (
          <section className="resume-section" key={id}>
            <h2>代表项目</h2>
            {view.projects.map((x) => {
              const meta = [x.role, x.stack].filter(Boolean).join(" · ");
              return (
                <article key={x.id}>
                  <h3>
                    {x.title}
                    {x.year && <small>{x.year}</small>}
                  </h3>
                  {(meta || x.link) && (
                    <p className="resume-project-meta">
                      {meta && <span>{meta}</span>}
                      {x.link && (
                        <a
                          className="resume-inline-link"
                          href={x.link}
                          target="_blank"
                          rel="noreferrer"
                        >
                          访问项目
                        </a>
                      )}
                    </p>
                  )}
                  {x.description && (
                    <p className="resume-multiline">{x.description}</p>
                  )}
                  {view.config.showProjectImages && x.coverUrl && (
                    <img
                      className="resume-project-image"
                      src={x.coverUrl}
                      alt={`${x.title}项目图片`}
                      loading="lazy"
                    />
                  )}
                  {x.result && <p className="resume-multiline">{x.result}</p>}
                </article>
              );
            })}
          </section>
        );
      case "education":
        return (
          <section className="resume-section" key={id}>
            <h2>教育背景</h2>
            {view.educations.map((x) => (
              <article className="resume-education-item" key={x.id}>
                <h3>
                  {x.company} · {x.position}
                  {x.period && <small>{x.period}</small>}
                </h3>
                {x.summary && <p className="resume-multiline">{x.summary}</p>}
              </article>
            ))}
          </section>
        );
    }
  };
  return (
    <main className="resume-page">
      <div className="resume-actions">
        <a href="/">
          <Icon name="arrow-left" /> 返回工作室
        </a>
        <details
          className="resume-export"
          ref={exportRef}
          onKeyDown={(event) => {
            if (event.key === "Escape") closeExport();
          }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              event.currentTarget.open = false;
          }}
        >
          <summary className="solid-button">
            导出 <Icon name="arrow-down" size={14} />
          </summary>
          <div className="resume-export-options">
            <button
              type="button"
              onClick={() => {
                closeExport();
                window.print();
              }}
            >
              PDF
            </button>
            <button type="button" onClick={downloadMarkdown}>
              Markdown
            </button>
          </div>
        </details>
      </div>
      {p.demo && (
        <p className="demo-note">示例简历 · 经历和项目信息待本人替换</p>
      )}
      <header className="resume-header">
        <h1>{p.name}</h1>
        <p className="resume-role">{p.role}</p>
        <div className="resume-meta">
          {p.location && <span>{p.location}</span>}
          {p.email && <a href={`mailto:${p.email}`}>{p.email}</a>}
          {p.phone && <a href={`tel:${p.phone}`}>{p.phone}</a>}
          {view.config.showAvailability && p.availability && (
            <span>{p.availability}</span>
          )}
        </div>
        {(p.websiteUrl || p.github) && (
          <div className="resume-links" aria-label="外部链接">
            {p.websiteUrl && (
              <a
                className="resume-link"
                href={p.websiteUrl}
                target="_blank"
                rel="noreferrer"
              >
                个人网站
              </a>
            )}
            {p.github && (
              <a
                className="resume-link"
                href={p.github}
                target="_blank"
                rel="noreferrer"
              >
                GitHub
              </a>
            )}
          </div>
        )}
      </header>
      {view.sections.map(renderSection)}
    </main>
  );
}
export default function Site() {
  const [content, setContent] = useState<Content | null>(readInitialContent),
    [error, setError] = useState(""),
    [progress, setProgress] = useState(0),
    [navigationTarget, setNavigationTarget] = useState<number | null>(null),
    [night, setNight] = useState(false),
    [reduced, setReduced] = useState(
      () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [selected, setSelected] = useState<Project | null>(null),
    [copied, setCopied] = useState("");
  const sections = useRef<(HTMLElement | null)[]>([]);
  const frame = useRef(0);
  const navigationFrame = useRef(0);
  useEffect(() => {
    const interrupt = () => {
      cancelAnimationFrame(navigationFrame.current);
      setNavigationTarget(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (
        [
          "ArrowDown",
          "ArrowUp",
          "PageDown",
          "PageUp",
          "Home",
          "End",
          " ",
          "Tab",
        ].includes(event.key)
      )
        interrupt();
    };
    window.addEventListener("wheel", interrupt, { passive: true });
    window.addEventListener("touchstart", interrupt, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(navigationFrame.current);
      window.removeEventListener("wheel", interrupt);
      window.removeEventListener("touchstart", interrupt);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  useEffect(() => {
    if (content) return;
    api("/api/content")
      .then((v) => setContent(v.content))
      .catch((e) => setError(e.message));
  }, [content]);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setReduced(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (!content) return;
    document.title = `${content.profile.name} — Digital Studio`;
    const update = () => {
      const nodes = sections.current.filter(Boolean) as HTMLElement[];
      if (!nodes.length) return;
      const offset = window.innerHeight * 0.36;
      const y = window.scrollY + offset;
      let index = 0;
      for (let i = 0; i < nodes.length; i++)
        if (y >= nodes[i].getBoundingClientRect().top + window.scrollY)
          index = i;
      const start = nodes[index].getBoundingClientRect().top + window.scrollY;
      const end = nodes[index + 1]
        ? nodes[index + 1].getBoundingClientRect().top + window.scrollY
        : start + nodes[index].offsetHeight;
      setProgress(
        Math.min(
          4,
          index + Math.max(0, Math.min(1, (y - start) / (end - start))),
        ),
      );
    };
    const schedule = () => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    update();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          entry.target.classList.toggle("in-view", entry.isIntersecting);
      },
      { rootMargin: "-8% 0px -6% 0px" },
    );
    document
      .querySelectorAll(".chapter-panel")
      .forEach((panel) => observer.observe(panel));
    const scrollToChapter = (index: number) => {
      const panel =
        sections.current[index]?.querySelector<HTMLElement>(".chapter-panel");
      if (panel)
        window.scrollTo(
          0,
          panel.getBoundingClientRect().top + window.scrollY - 90,
        );
    };
    const initialProject = projectFromHash(content.projects);
    if (initialProject) {
      setSelected(initialProject);
      scrollToChapter(2);
    } else {
      const hashIndex = chapters.findIndex(
        (chapter) => `#${chapter[0]}` === location.hash,
      );
      if (hashIndex > 0) scrollToChapter(hashIndex);
    }
    const onPopState = () => {
      if (location.pathname === "/resume") return;
      setSelected(projectFromHash(content.projects));
    };
    const onHashChange = (event: HashChangeEvent) => {
      if (location.pathname === "/resume") return;
      const match = projectFromHash(content.projects);
      setSelected(match);
      if (match) return;
      try {
        if (new URL(event.oldURL).hash.startsWith("#project-")) return;
      } catch {
        // Ignore malformed oldURL and fall through to chapter scroll.
      }
      const hashIndex = chapters.findIndex(
        (chapter) => `#${chapter[0]}` === location.hash,
      );
      if (hashIndex > 0) scrollToChapter(hashIndex);
      else if (location.hash === "#hello") window.scrollTo(0, 0);
    };
    window.addEventListener("popstate", onPopState);
    window.addEventListener("hashchange", onHashChange);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [content]);
  const navigate = (i: number) => {
    const node = sections.current[i];
    if (!node) return;
    const panel = node.querySelector(".chapter-panel") as HTMLElement;
    const destination =
      i === 0 ? 0 : panel.getBoundingClientRect().top + window.scrollY - 90;
    cancelAnimationFrame(navigationFrame.current);
    setNavigationTarget(i);
    const from = window.scrollY;
    const to = Math.max(
      0,
      Math.min(
        destination,
        document.documentElement.scrollHeight - innerHeight,
      ),
    );
    const start = performance.now();
    const duration = reduced
      ? 0
      : Math.min(850, 420 + Math.abs(to - from) * 0.06);
    const animate = (now: number) => {
      const t = duration ? Math.min(1, (now - start) / duration) : 1;
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      window.scrollTo({ top: from + (to - from) * eased, behavior: "instant" });
      if (t < 1) navigationFrame.current = requestAnimationFrame(animate);
      else
        navigationFrame.current = requestAnimationFrame(() =>
          setNavigationTarget(null),
        );
    };
    navigationFrame.current = requestAnimationFrame(animate);
    history.replaceState(null, "", `#${chapters[i][0]}`);
  };
  const active = navigationTarget ?? Math.min(4, Math.floor(progress));
  useEffect(() => {
    if (
      !content ||
      location.pathname === "/resume" ||
      navigationTarget !== null ||
      selected ||
      location.hash.startsWith("#project-")
    )
      return;
    const next = active === 0 ? "" : `#${chapters[active][0]}`;
    if (next && location.hash !== next) history.replaceState(null, "", next);
    else if (!next && location.hash && location.hash !== "#hello")
      history.replaceState(null, "", location.pathname + location.search);
  }, [active, content, navigationTarget, selected]);
  const openProject = useCallback((project: Project) => {
    setSelected(project);
    const hash = `#project-${encodeURIComponent(project.id)}`;
    if (location.hash !== hash)
      history.pushState({ project: project.id }, "", hash);
  }, []);
  const closeProject = useCallback(() => {
    setSelected(null);
    if (!location.hash.startsWith("#project-")) return;
    if (history.state?.project) history.back();
    else history.replaceState(null, "", "#work");
  }, []);
  const copy = async () => {
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content.profile.email);
      setCopied("邮箱已复制");
    } catch {
      setCopied("请长按或选中邮箱复制");
    }
    setTimeout(() => setCopied(""), 3000);
  };
  if (error)
    return (
      <main className="page-loading">
        <h1>工作室暂时没能打开</h1>
        <p>{error}</p>
        <button className="solid-button" onClick={() => location.reload()}>
          重新加载
        </button>
      </main>
    );
  if (!content)
    return (
      <main className="page-loading">
        <span className="loading-mark">N.</span>
        <p>正在打开工作室…</p>
      </main>
    );
  if (location.pathname === "/resume") return <Resume content={content} />;
  const p = content.profile;
  return (
    <div
      className={`site immersive ${night ? "night" : ""}`}
      data-chapter={active}
    >
      <a className="skip-link" href="#main-content">
        跳到简历内容
      </a>
      <header className="site-header">
        <a
          className="wordmark"
          href="#hello"
          onClick={(e) => {
            e.preventDefault();
            navigate(0);
          }}
        >
          {p.name}

          <small>PERSONAL STUDIO</small>
        </a>
        <nav aria-label="主导航">
          {chapters.slice(1, 4).map((c, i) => (
            <button
              key={c[0]}
              className={active === i + 1 ? "active" : ""}
              onClick={() => navigate(i + 1)}
            >
              {c[1]}
            </button>
          ))}
        </nav>
        <div className="header-actions">
          <div className="scene-controls">
            <button
              className="icon-btn"
              aria-label={night ? "切换日间灯光" : "切换夜间灯光"}
              aria-pressed={night}
              title="切换灯光"
              onClick={() => setNight((v) => !v)}
            >
              <Icon name={night ? "moon" : "sun"} size={18} />
            </button>
            <button
              className="icon-btn"
              aria-label={reduced ? "开启滚动镜头" : "固定总览视角"}
              aria-pressed={reduced}
              title="镜头动画"
              onClick={() => setReduced((v) => !v)}
            >
              <Icon name={reduced ? "play" : "pause"} size={18} />
            </button>
          </div>
          <button className="header-contact" onClick={() => navigate(4)}>
            联系我
          </button>
        </div>
      </header>
      <aside className="scene-stage" aria-label="交互式房间">
        <div className="scene-topline">
          <span>
            <i className="live-dot" />{" "}
            {night ? "EVENING IN THE STUDIO" : "A DAY IN THE STUDIO"}
          </span>
          <span>EST. 2026</span>
        </div>
        <div className="scene-lettering" aria-hidden="true">
          the studio.
        </div>
        <Suspense
          fallback={
            <div className="room-fallback">
              <img src="/room-fallback.svg" alt="正在加载三维工作室" />
            </div>
          }
        >
          <Room
            progress={progress}
            night={night}
            reduced={reduced}
            onNavigate={navigate}
            onLamp={() => setNight((v) => !v)}
          />
        </Suspense>
        <div className="scene-caption">
          <div>
            <span className="scene-number">0{active + 1}</span>
            <div>
              <b>{chapters[active][2]}</b>
              <small>
                {
                  [
                    "想法从这里开始",
                    "从能力到完整交付",
                    "用项目展示实践",
                    "把经验变成向前的底气",
                    "下一段故事，也许和你有关",
                  ][active]
                }
              </small>
            </div>
          </div>
        </div>
        <div className="scene-hint">
          滚动探索房间 <span>·</span> 也可以点点电脑和台灯
        </div>
      </aside>
      <main id="main-content" className="story-content">
        <Chapter
          id="hello"
          sectionRef={(e) => {
            sections.current[0] = e;
          }}
          className="story-section hero"
        >
          <h1>{p.role}</h1>

          <p className="hero-identity">
            {p.name} · {p.location} · {p.availability}
          </p>
          <p className="intro-text">{p.intro}</p>
          <div className="hero-skills" aria-label="核心技能">
            {content.skills.map((skill) => (
              <p key={skill.id}>
                <strong>{skill.title}</strong>
                <span>
                  {skill.items
                    .split(/[,，\n]/)
                    .slice(0, 5)
                    .join(" · ")}
                </span>
              </p>
            ))}
          </div>
          <div className="hero-actions">
            <a
              className="solid-button"
              href={p.resumeUrl || "/resume"}
              target="_blank"
              rel="noreferrer"
            >
              查看简历
            </a>
            {p.email && (
              <a className="hero-email" href={`mailto:${p.email}`}>
                联系我
              </a>
            )}
            {p.websiteUrl && (
              <a
                className="contact-link hero-external-link"
                href={p.websiteUrl}
                target="_blank"
                rel="noreferrer"
              >
                <span className="contact-link-copy">
                  <small>WEB</small>
                  <strong>个人网站</strong>
                </span>
                <Icon name="arrow-up-right" size={14} />
              </a>
            )}
            {p.github && (
              <a
                className="contact-link hero-external-link"
                href={p.github}
                target="_blank"
                rel="noreferrer"
              >
                <span className="contact-link-copy">
                  <small>CODE</small>
                  <strong>GitHub</strong>
                </span>
                <Icon name="arrow-up-right" size={14} />
              </a>
            )}
          </div>
        </Chapter>
        <Chapter
          id="toolbox"
          sectionRef={(e) => {
            sections.current[1] = e;
          }}
          className="story-section"
        >
          <div className="section-kicker">
            <span>01 / CORE SKILLS</span>
          </div>
          <h2>核心技能</h2>
          <p className="section-intro">
            从 Agent 应用到产品交付，关注完整工程实践。
          </p>
          <div className="skill-list">
            {content.skills.map((s) => (
              <article key={s.id}>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.description}</p>
                  <div className="tags">
                    {s.items
                      .split(/[,，\n]/)
                      .filter(Boolean)
                      .map((t, j) => (
                        <span key={j}>{t.trim()}</span>
                      ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
          {content.interests.length > 0 && (
            <>
              <div className="interest-header">工作之外</div>
              <div className="interests">
                {content.interests.map((x, i) => (
                  <article key={x.id}>
                    <span>0{i + 1}</span>
                    <h4>{x.title}</h4>
                    <p>{x.description}</p>
                  </article>
                ))}
              </div>
            </>
          )}
        </Chapter>
        <Chapter
          id="work"
          sectionRef={(e) => {
            sections.current[2] = e;
          }}
          className="story-section works"
        >
          <div className="section-kicker">
            <span>02 / THE WORK</span>
            <span>
              {String(content.projects.length).padStart(2, "0")} PROJECTS
            </span>
          </div>
          <h2>项目</h2>
          <div className="project-list">
            {content.projects.map((project, i) => (
              <button
                className="project-card"
                key={project.id}
                onClick={() => openProject(project)}
                aria-label={`查看项目：${project.title}`}
              >
                <ProjectArt project={project} />
                <div className="project-heading">
                  <div>
                    <small>
                      {String(i + 1).padStart(2, "0")} / {project.category}
                    </small>
                    <h3>{project.title}</h3>
                  </div>
                </div>
                <p>{project.description}</p>
                <p className="project-role">
                  <strong>{project.role}</strong> · {project.result}
                </p>
                <div className="tags">
                  {project.stack
                    .split(/[,，]/)
                    .filter(Boolean)
                    .map((t, j) => (
                      <span key={j}>{t.trim()}</span>
                    ))}
                </div>
              </button>
            ))}
            {!content.projects.length && (
              <p className="empty-public">新作品正在酝酿中，敬请期待。</p>
            )}
          </div>
        </Chapter>
        <Chapter
          id="story"
          sectionRef={(e) => {
            sections.current[3] = e;
          }}
          className="story-section"
        >
          <div className="section-kicker">
            <span>03 / THE JOURNEY</span>
          </div>
          <h2>工作经历</h2>
          <p className="section-intro">每一段经历，都留下了一点新的自己。</p>
          <div className="timeline">
            {content.experiences
              .filter((x) => experienceKind(x) === "work")
              .map((x) => (
                <article key={x.id}>
                  <span className="timeline-dot" />
                  <small>{x.period}</small>
                  <h3>{x.position}</h3>
                  <div className="company">{x.company}</div>
                  <p>{x.summary}</p>
                </article>
              ))}
          </div>
          {content.experiences
            .filter((x) => experienceKind(x) === "education")
            .map((x) => (
              <div className="education" key={x.id}>
                <h3>教育背景</h3>
                <p>
                  {x.company} · {x.position} {x.period}
                </p>
              </div>
            ))}
          <div className="about-note">
            <span>“</span>
            <p className="about-copy">{p.about}</p>
            <small>— {p.name}, ON THE WAY</small>
          </div>
        </Chapter>
        <Chapter
          id="contact"
          sectionRef={(e) => {
            sections.current[4] = e;
          }}
          className="story-section contact"
        >
          <div className="section-kicker">
            <span>04 / WHAT'S NEXT?</span>
          </div>
          <h2>保持联系</h2>
          <p className="section-intro">
            有一个想法，或只是想打个招呼？
            <br />
            我的工作室，随时欢迎新的对话。
          </p>
          {p.email && (
            <div className="email-row">
              <a href={`mailto:${p.email}`} className="email-link">
                {p.email}
              </a>
              <button
                className="icon-btn"
                data-success={copied === "邮箱已复制"}
                onClick={copy}
                aria-label="复制邮箱"
              >
                <Icon
                  name={copied === "邮箱已复制" ? "check" : "copy"}
                  size={18}
                />
              </button>
            </div>
          )}
          <span className="copy-status" role="status">
            {copied}
          </span>
          <div className="contact-links" aria-label="外部链接">
            {p.github && (
              <a
                className="contact-link"
                href={p.github}
                target="_blank"
                rel="noreferrer"
              >
                <span className="contact-link-copy">
                  <small>CODE</small>
                  <strong>GitHub</strong>
                </span>
                <Icon name="arrow-up-right" size={15} />
              </a>
            )}
            {p.websiteUrl && (
              <a
                className="contact-link"
                href={p.websiteUrl}
                target="_blank"
                rel="noreferrer"
              >
                <span className="contact-link-copy">
                  <small>WEB</small>
                  <strong>个人网站</strong>
                </span>
                <Icon name="arrow-up-right" size={15} />
              </a>
            )}
            <a
              className="contact-link"
              href={p.resumeUrl || "/resume"}
              target="_blank"
              rel="noreferrer"
            >
              <span className="contact-link-copy">
                <small>PROFILE</small>
                <strong>查看简历</strong>
              </span>
              <Icon name="arrow-up-right" size={15} />
            </a>
          </div>
          <div className="contact-location">
            <span>{p.location}</span>
            <span>{p.availability}</span>
          </div>
          <footer>
            <span>
              © {new Date().getFullYear()} {p.name}
              {p.demo && <small className="demo-note">示例资料</small>}
            </span>
            <a href="/admin">内容管理</a>
          </footer>
        </Chapter>
      </main>
      <nav className="chapter-dock" data-active={active} aria-label="章节导航">
        {chapters.slice(1, 4).map((c, i) => (
          <button
            key={c[0]}
            aria-label={c[1]}
            aria-current={active === i + 1 ? "step" : undefined}
            className={active === i + 1 ? "active" : ""}
            onClick={() => navigate(i + 1)}
          >
            <span>0{i + 2}</span>
            <b>{c[1]}</b>
          </button>
        ))}
      </nav>
      {selected && <ProjectDialog project={selected} onClose={closeProject} />}
    </div>
  );
}
