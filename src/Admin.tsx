import { DragDropProvider } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { ChevronDown, GripVertical } from "lucide-react";
import { useEffect, useId, useState, type ReactNode, type Ref } from "react";
import Icon from "./Icon";
import {
  api,
  type Content,
  type ResumeConfig,
  type ResumeSectionConfig,
} from "./types";
import {
  experienceKind,
  normalizeResumeConfig,
  RESUME_SECTION_META,
} from "./resume-export";
import "./admin.css";
type Section = keyof Content;
type ListSection = "projects" | "experiences" | "skills" | "interests";
const isListSection = (s: Section): s is ListSection =>
  s !== "profile" && s !== "resume";
type Field = {
  key: string;
  label: string;
  type?: "textarea" | "url" | "email" | "checkbox" | "color" | "file" | "select";
  options?: ReadonlyArray<{ value: string; label: string }>;
  defaultChecked?: boolean;
  defaultValue?: (record: Record<string, unknown>) => string;
  hint?: string;
  required?: boolean;
};
const labels: Record<Section, string> = {
  profile: "个人资料",
  projects: "项目",
  experiences: "经历与教育",
  skills: "技能工具",
  interests: "生活与兴趣",
  resume: "简历设置",
};
const fields: Record<Exclude<Section, "resume">, Field[]> = {
  profile: [
    { key: "name", label: "显示姓名", required: true },
    { key: "role", label: "职业定位", required: true },
    {
      key: "headline",
      label: "首页大标题",
      type: "textarea",
      required: true,
      hint: "支持换行，建议两行简短文字。",
    },
    { key: "intro", label: "首页自我介绍", type: "textarea" },
    { key: "about", label: "关于我", type: "textarea" },
    {
      key: "resumeSummary",
      label: "简历个人简介",
      type: "textarea",
      hint: "选填，用于简历顶部的职业概要；留空时自动使用「关于我」。",
    },
    { key: "location", label: "所在地" },
    { key: "email", label: "联系邮箱", type: "email" },
    {
      key: "phone",
      label: "联系电话",
      hint: "选填，仅在简历页与导出文件中显示，不在首页公开。",
    },
    { key: "availability", label: "合作状态" },
    { key: "github", label: "GitHub 链接", type: "url" },
    {
      key: "websiteUrl",
      label: "个人网站链接",
      type: "url",
      hint: "填写你希望访客打开的个人网站地址。",
    },
    {
      key: "resumeUrl",
      label: "外部简历链接",
      type: "url",
      hint: "留空时使用网站内置简历，可导出为 PDF 或 Markdown。",
    },
    {
      key: "demo",
      label: "显示「示例资料」标记",
      type: "checkbox",
      hint: "替换为自己的真实内容后，可以关闭。",
    },
  ],
  projects: [
    { key: "title", label: "项目名称", required: true },
    { key: "category", label: "项目分类" },
    { key: "year", label: "年份" },
    { key: "description", label: "项目介绍", type: "textarea" },
    { key: "role", label: "我的角色" },
    {
      key: "stack",
      label: "技术与工具",
      hint: "使用逗号分隔，例如 React, Three.js",
    },
    { key: "result", label: "项目思考与成果", type: "textarea" },
    {
      key: "link",
      label: "项目访问链接",
      type: "url",
      hint: "留空时只展示站内详情。",
    },
    {
      key: "coverText",
      label: "封面主文案",
      type: "textarea",
      hint: "支持换行，会显示在项目卡片和详情顶部的设计封面中。",
    },
    {
      key: "coverUrl",
      label: "详情内容图片",
      type: "file",
      hint: "上传后显示在项目详情内容中，不会替换设计封面；支持 JPG、PNG、WebP、GIF，单张不超过 8MB。",
    },
    { key: "color", label: "封面配色", type: "color" },
    {
      key: "showInResume",
      label: "在简历中显示",
      type: "checkbox",
      defaultChecked: true,
      hint: "关闭后仅在首页作品区展示，不出现在简历与导出文件中。",
    },
  ],
  experiences: [
    { key: "company", label: "公司 / 学校 / 组织", required: true },
    { key: "position", label: "职位 / 专业", required: true },
    {
      key: "kind",
      label: "经历类型",
      type: "select",
      options: [
        { value: "work", label: "工作经历" },
        { value: "education", label: "教育背景" },
      ],
      defaultValue: (record) =>
        experienceKind({
          id: String(record.id ?? ""),
          kind:
            record.kind === "work" || record.kind === "education"
              ? record.kind
              : undefined,
        }),
      hint: "首页和简历会按类型将工作经历与教育背景分开展示。",
    },
    { key: "period", label: "时间段", hint: "例如 2024 — 至今" },
    { key: "summary", label: "经历描述", type: "textarea" },
  ],
  skills: [
    { key: "title", label: "能力分组", required: true },
    {
      key: "items",
      label: "技能清单",
      type: "textarea",
      hint: "使用逗号或换行分隔。",
    },
    { key: "description", label: "简短介绍", type: "textarea" },
  ],
  interests: [
    { key: "title", label: "兴趣名称", required: true },
    { key: "description", label: "兴趣描述", type: "textarea" },
  ],
};
const templates = {
  projects: {
    title: "新的项目",
    category: "SELECTED WORK",
    year: String(new Date().getFullYear()),
    description: "",
    role: "",
    stack: "",
    result: "",
    link: "",
    coverText: "",
    coverUrl: "",
    showInResume: true,
    color: "sage",
  },
  experiences: {
    company: "新的经历",
    position: "职位 / 专业",
    kind: "work",
    period: "",
    summary: "",
  },
  skills: { title: "新的能力", items: "", description: "" },
  interests: { title: "新的兴趣", description: "" },
};
function SortableEditor({
  onMove,
  children,
}: {
  onMove: (from: number, to: number) => void;
  children: ReactNode;
}) {
  return (
    <DragDropProvider
      onDragEnd={({ canceled, operation: { source } }) => {
        if (!canceled && isSortable(source))
          onMove(source.initialIndex, source.index);
      }}
    >
      {children}
    </DragDropProvider>
  );
}

function SortHandle({
  label,
  helpId,
  handleRef,
}: {
  label: string;
  helpId: string;
  handleRef: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      type="button"
      className="icon-btn sort-handle"
      ref={handleRef}
      aria-label={`拖动排序：${label}`}
      aria-describedby={helpId}
    >
      <GripVertical size={18} aria-hidden="true" />
    </button>
  );
}

function SortButtons({
  label,
  index,
  count,
  onMove,
}: {
  label: string;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
}) {
  return (
    <div className="item-actions">
      <button
        type="button"
        className="icon-btn"
        disabled={index === 0}
        aria-label={`上移 ${label}`}
        onClick={() => onMove(index, index - 1)}
      >
        <Icon name="arrow-up" size={15} />
      </button>
      <button
        type="button"
        className="icon-btn"
        disabled={index === count - 1}
        aria-label={`下移 ${label}`}
        onClick={() => onMove(index, index + 1)}
      >
        <Icon name="arrow-down" size={15} />
      </button>
    </div>
  );
}

function moveItem(items: unknown[], from: number, to: number) {
  if (from < 0 || from >= items.length || to < 0 || to >= items.length) return;
  const [item] = items.splice(from, 1);
  items.splice(to, 0, item);
}

function EditorItem({
  id,
  label,
  index,
  count,
  busy,
  expanded,
  onToggle,
  onMove,
  children,
}: {
  id: string;
  label: string;
  index: number;
  count: number;
  busy: boolean;
  expanded: boolean;
  onToggle: () => void;
  onMove: (from: number, to: number) => void;
  children: ReactNode;
}) {
  const panelId = useId();
  const { ref, handleRef, isDragging } = useSortable({
    id,
    index,
    disabled: busy,
  });
  return (
    <li
      className="editor-card editor-item"
      ref={ref}
      data-dragging={isDragging}
    >
      <header>
        <SortHandle
          label={label}
          helpId="editor-sort-help"
          handleRef={handleRef}
        />
        <button
          type="button"
          className="editor-item-toggle"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={onToggle}
        >
          <span className="item-number" aria-hidden="true">
            {String(index + 1).padStart(2, "0")}
          </span>
          <strong>{label}</strong>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        <SortButtons
          label={label}
          index={index}
          count={count}
          onMove={onMove}
        />
      </header>
      <div id={panelId} hidden={!expanded}>
        {expanded && children}
      </div>
    </li>
  );
}

function ResumeModule({
  entry,
  index,
  count,
  busy,
  onMove,
  onVisibility,
}: {
  entry: ResumeSectionConfig;
  index: number;
  count: number;
  busy: boolean;
  onMove: (from: number, to: number) => void;
  onVisibility: (visible: boolean) => void;
}) {
  const { ref, handleRef, isDragging } = useSortable({
    id: entry.id,
    index,
    disabled: busy,
  });
  const meta = RESUME_SECTION_META.find((item) => item.id === entry.id)!;
  return (
    <li className="resume-config-row" ref={ref} data-dragging={isDragging}>
      <SortHandle
        label={meta.label}
        helpId="resume-sort-help"
        handleRef={handleRef}
      />
      <label className="resume-config-toggle">
        <input
          type="checkbox"
          checked={entry.visible}
          onChange={(e) => onVisibility(e.currentTarget.checked)}
        />
        <span>
          <strong>{meta.label}</strong>
          <small>{meta.hint}</small>
        </span>
      </label>
      <SortButtons
        label={meta.label}
        index={index}
        count={count}
        onMove={onMove}
      />
    </li>
  );
}

export default function Admin() {
  const [content, setContent] = useState<Content | null>(null),
    [revision, setRevision] = useState(0),
    [section, setSection] = useState<Section>("profile"),
    [loading, setLoading] = useState(true),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [dirty, setDirty] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(""),
    [publishedAt, setPublishedAt] = useState(""),
    [removeId, setRemoveId] = useState<string | null>(null),
    [expandedItems, setExpandedItems] = useState<
      Partial<Record<ListSection, string[]>>
    >({});
  const load = () =>
    api("/api/admin/content")
      .then((v) => {
        setContent(v.content);
        setRevision(v.revision);
        setPublishedAt(v.publishedAt);
        setDirty(false);
      })
      .catch((e) => {
        if (e.status !== 401) setError(e.message);
      })
      .finally(() => setLoading(false));
  useEffect(() => {
    load();
    document.title = "内容管理 — Neo Studio";
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const guard = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/login", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      setPassword("");
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const edit = (key: string, value: string | boolean, index?: number) => {
    setContent((old) => {
      if (!old) return old;
      const next = structuredClone(old);
      if (section === "profile")
        (next.profile as unknown as Record<string, unknown>)[key] = value;
      else if (isListSection(section))
        (next[section][index!] as unknown as Record<string, unknown>)[key] =
          value;
      return next;
    });
    setDirty(true);
    setNotice("");
  };
  const editResume = (updater: (current: ResumeConfig) => ResumeConfig) => {
    setContent((old) => {
      if (!old) return old;
      const next = structuredClone(old);
      next.resume = updater(normalizeResumeConfig(old.resume));
      return next;
    });
    setDirty(true);
    setNotice("");
  };
  const save = async (publish: boolean) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const v = await api("/api/admin/content", {
        method: "PUT",
        body: JSON.stringify({ content, revision, publish }),
      });
      setRevision(v.revision);
      setPublishedAt(v.publishedAt);
      setDirty(false);
      setNotice(
        publish
          ? "已发布。打开前台即可看到最新内容。"
          : "草稿已保存，前台内容未改变。",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const add = () => {
    if (!isListSection(section)) return;
    const id = crypto.randomUUID();
    setContent((old) => {
      const n = structuredClone(old!);
      (n[section] as unknown[]).push({ ...templates[section], id });
      return n;
    });
    setExpandedItems((old) => ({
      ...old,
      [section]: [...(old[section] ?? []), id],
    }));
    setDirty(true);
  };
  const remove = (id: string) => {
    if (!isListSection(section)) return;
    setContent((old) => {
      const n = structuredClone(old!);
      (n[section] as unknown) = n[section].filter((x) => x.id !== id);
      return n;
    });
    setExpandedItems((old) => ({
      ...old,
      [section]: old[section]?.filter((itemId) => itemId !== id),
    }));
    setDirty(true);
    setRemoveId(null);
  };
  const move = (from: number, to: number) => {
    if (busy || from === to || !isListSection(section)) return;
    setContent((old) => {
      const n = structuredClone(old!);
      moveItem(n[section], from, to);
      return n;
    });
    setDirty(true);
    setNotice("");
  };
  const logout = async () => {
    if (dirty && !confirm("有未保存的修改，仍然退出？")) return;
    try {
      await api("/api/logout", { method: "POST" });
      setContent(null);
      setDirty(false);
      setNotice("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const uploadImage = async (file: File | undefined, index?: number) => {
    if (!file || section !== "projects" || index === undefined) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const body = new FormData();
      body.append("file", file);
      const value = await api("/api/admin/uploads", {
        method: "POST",
        body,
      });
      edit("coverUrl", value.url, index);
      setNotice("详情内容图片已上传，请保存草稿或发布。");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const exportJSON = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(content, null, 2)], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `neo-studio-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const field = (f: Field, record: Record<string, unknown>, index?: number) => {
    const id = `${section}-${index ?? "profile"}-${f.key}`;
    const currentValue = String(
      record[f.key] ?? (f.defaultValue ? f.defaultValue(record) : ""),
    );
    const checked = f.defaultChecked
      ? record[f.key] !== false
      : Boolean(record[f.key]);
    return (
      <div
        className={`field ${f.type === "textarea" ? "wide" : ""} ${f.type === "checkbox" ? "checkbox-field wide" : ""}`}
        key={f.key}
      >
        <label htmlFor={id}>
          {f.label}
          {f.required && <span> *</span>}
        </label>
        {f.type === "checkbox" ? (
          <input
            id={id}
            type="checkbox"
            checked={checked}
            onChange={(e) => edit(f.key, e.target.checked, index)}
          />
        ) : f.type === "select" ? (
          <select
            id={id}
            value={currentValue}
            onChange={(e) => edit(f.key, e.target.value, index)}
          >
            {(f.options || []).map((option) => (
              <option value={option.value} key={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : f.type === "file" ? (
          <div className="image-field">
            {currentValue && (
              <div className="image-preview">
                <img src={currentValue} alt="项目详情图片预览" />
                <button
                  type="button"
                  onClick={() => edit(f.key, "", index)}
                >
                  移除图片
                </button>
              </div>
            )}
            <input
              id={id}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => {
                void uploadImage(e.target.files?.[0], index);
                e.currentTarget.value = "";
              }}
            />
            <input
              className="image-url-input"
              type="url"
              value={currentValue}
              placeholder="或粘贴公开图片链接"
              onChange={(e) => edit(f.key, e.target.value, index)}
            />
          </div>
        ) : f.type === "textarea" ? (
          <textarea
            id={id}
            required={f.required}
            maxLength={f.key === "headline" ? 160 : 6000}
            value={String(record[f.key] ?? "")}
            rows={f.key === "headline" ? 2 : 4}
            onChange={(e) => edit(f.key, e.target.value, index)}
          />
        ) : f.type === "color" ? (
          <select
            id={id}
            value={String(record[f.key])}
            onChange={(e) => edit(f.key, e.target.value, index)}
          >
            <option value="sage">鼠尾草绿 / Sage</option>
            <option value="blue">雾蓝 / Blue</option>
            <option value="clay">陶土 / Clay</option>
          </select>
        ) : (
          <input
            id={id}
            required={f.required}
            type={f.type || "text"}
            maxLength={f.type === "url" ? 2048 : 160}
            value={String(record[f.key] ?? "")}
            onChange={(e) => edit(f.key, e.target.value, index)}
          />
        )}
        {f.hint && <small>{f.hint}</small>}
      </div>
    );
  };
  if (loading) return <div className="page-loading">正在打开内容管理…</div>;
  if (!content)
    return (
      <main className="login-page">
        <a href="/" className="login-back">
          <Icon name="arrow-left" /> 返回工作室
        </a>
        <div className="login-card">
          <div className="login-mark">N.</div>
          <div className="eyebrow">BEHIND THE SCENES</div>
          <h1>
            你的故事，
            <br />
            <em>由你来写。</em>
          </h1>
          <p>登录工作室，更新资料与作品。</p>
          <form onSubmit={login}>
            <label htmlFor="password">管理员密码</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              maxLength={512}
            />
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="solid-button" disabled={busy} aria-busy={busy}>
              {busy ? (
                "正在登录…"
              ) : (
                <>
                  进入内容管理 <Icon name="arrow-up-right" />
                </>
              )}
            </button>
          </form>
          <small>首次本地启动的密码保存在项目 .env 文件中。</small>
        </div>
        <span className="login-decoration" aria-hidden="true">
          studio.
        </span>
      </main>
    );
  const items = isListSection(section) ? content[section] : [];
  const expandedIds = isListSection(section)
    ? (expandedItems[section] ?? [])
    : [];
  const setExpandedIds = (ids: string[]) => {
    if (!isListSection(section)) return;
    setExpandedItems((old) => ({ ...old, [section]: ids }));
    if (removeId && !ids.includes(removeId)) setRemoveId(null);
  };
  const resumeConfig = normalizeResumeConfig(content.resume);
  const moveResumeModule = (from: number, to: number) => {
    if (busy || from === to) return;
    editResume((current) => {
      const sections = [...current.sections];
      moveItem(sections, from, to);
      return { ...current, sections };
    });
  };
  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <a href="/" className="wordmark">
          {content.profile.name}
          <span>®</span>
          <small>STUDIO MANAGER</small>
        </a>
        <div className="admin-nav-title">内容工作台</div>
        <nav aria-label="管理内容">
          {(Object.keys(labels) as Section[]).map((key, i) => (
            <button
              className={section === key ? "active" : ""}
              onClick={() => {
                setSection(key);
                setRemoveId(null);
              }}
              key={key}
            >
              <span>0{i + 1}</span>
              {labels[key]}
              {isListSection(key) && <b>{content[key].length}</b>}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <a href="/" target="_blank" rel="noreferrer">
            查看已发布网站 <Icon name="arrow-up-right" size={14} />
          </a>
          <a href="/resume" target="_blank" rel="noreferrer">
            预览在线简历 <Icon name="arrow-up-right" size={14} />
          </a>
          <button onClick={exportJSON}>
            导出内容备份 <Icon name="arrow-down" size={14} />
          </button>
          <button onClick={logout}>
            <Icon name="logout" size={14} /> 退出登录
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <header className="admin-toolbar">
          <div>
            <span className={`save-state ${dirty ? "dirty" : ""}`}>
              <i />
              {dirty ? "有未保存修改" : "所有修改已保存"}
            </span>
            <small>草稿版本 {revision}</small>
          </div>
          <div className="admin-actions">
            <button
              className="outline-button"
              onClick={() => save(false)}
              disabled={busy}
              aria-busy={busy}
            >
              <Icon name="save" size={14} /> {busy ? "处理中…" : "保存草稿"}
            </button>
            <button
              className="solid-button"
              onClick={() => save(true)}
              disabled={busy}
              aria-busy={busy}
            >
              <Icon name="publish" size={14} /> 发布到网站
            </button>
          </div>
        </header>
        <div className="admin-body">
          <div className="admin-title">
            <div>
              <div className="eyebrow">YOUR STORY, YOUR SPACE</div>
              <h1>{labels[section]}</h1>
              <p>
                {section === "profile"
                  ? "在这里介绍你自己。内容会自动同步到首页、联系区域与简历。"
                  : section === "resume"
                    ? "调整简历模块顺序、显隐与导出细节。网页预览、PDF 打印与 Markdown 导出会自动保持一致。"
                    : "管理条目与展示顺序。保存草稿后，点击发布才会更新公开网站。"}
              </p>
            </div>
            {isListSection(section) ? (
              <button
                className="solid-button"
                onClick={add}
                disabled={busy || items.length >= 60}
              >
                <Icon name="plus" size={16} /> 添加条目
              </button>
            ) : section === "resume" ? (
              <a
                className="outline-button"
                href="/resume"
                target="_blank"
                rel="noreferrer"
              >
                预览简历 <Icon name="arrow-up-right" size={14} />
              </a>
            ) : null}
          </div>
          {content.profile.demo && (
            <div className="admin-demo">
              <span>
                <Icon name="sparkles" size={23} />
              </span>
              <div>
                <strong>先从示例开始，慢慢变成你。</strong>
                <p>
                  当前资料包含虚构项目与经历。替换完成后，可在个人资料中关闭示例标记。
                </p>
              </div>
            </div>
          )}
          {notice && (
            <div className="form-success" role="status">
              <Icon name="check" size={16} /> {notice}
            </div>
          )}
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
          <fieldset
            disabled={busy}
            aria-busy={busy}
            className="editor-fieldset"
          >
            {section === "profile" ? (
              <section className="editor-card">
                <div className="editor-grid">
                  {fields.profile.map((f) =>
                    field(
                      f,
                      content.profile as unknown as Record<string, unknown>,
                    ),
                  )}
                </div>
              </section>
            ) : section === "resume" ? (
              <>
                <section className="editor-card">
                  <h2 className="resume-config-title">模块顺序与显隐</h2>
                  <p id="resume-sort-help">
                    拖动左侧手柄排序。键盘可按空格拾取、方向键移动，再按空格放下，或按
                    Esc 取消。勾选模块即可显示。
                  </p>
                  <SortableEditor onMove={moveResumeModule}>
                    <ol className="resume-config-list">
                      {resumeConfig.sections.map((entry, index) => (
                        <ResumeModule
                          key={entry.id}
                          entry={entry}
                          index={index}
                          count={resumeConfig.sections.length}
                          busy={busy}
                          onMove={moveResumeModule}
                          onVisibility={(visible) =>
                            editResume((current) => ({
                              ...current,
                              sections: current.sections.map((item) =>
                                item.id === entry.id
                                  ? { ...item, visible }
                                  : item,
                              ),
                            }))
                          }
                        />
                      ))}
                    </ol>
                  </SortableEditor>
                </section>
                <section className="editor-card">
                  <h2 className="resume-config-title">展示细节</h2>
                  <div className="editor-grid">
                    <div className="field checkbox-field wide">
                      <label htmlFor="resume-showProjectImages">
                        在简历中显示项目配图
                      </label>
                      <input
                        id="resume-showProjectImages"
                        type="checkbox"
                        checked={resumeConfig.showProjectImages}
                        onChange={(e) =>
                          editResume((current) => ({
                            ...current,
                            showProjectImages: e.target.checked,
                          }))
                        }
                      />
                      <small>
                        开启后会展示项目详情图片；导出紧凑版 A4 PDF 时建议关闭。
                      </small>
                    </div>
                    <div className="field checkbox-field wide">
                      <label htmlFor="resume-showAvailability">
                        在简历头部显示合作 / 求职状态
                      </label>
                      <input
                        id="resume-showAvailability"
                        type="checkbox"
                        checked={resumeConfig.showAvailability}
                        onChange={(e) =>
                          editResume((current) => ({
                            ...current,
                            showAvailability: e.target.checked,
                          }))
                        }
                      />
                      <small>
                        控制是否在简历头部展示个人资料中的「合作状态」。
                      </small>
                    </div>
                  </div>
                </section>
              </>
            ) : items.length ? (
              <>
                <div className="editor-list-tools">
                  <p id="editor-sort-help">
                    拖动左侧手柄排序，点击条目标题展开或折叠。键盘可按空格拾取、方向键移动、空格放下，或按
                    Esc 取消。
                  </p>
                  <div>
                    <button
                      type="button"
                      className="outline-button"
                      disabled={expandedIds.length === items.length}
                      onClick={() =>
                        setExpandedIds(items.map((item) => item.id))
                      }
                    >
                      全部展开
                    </button>
                    <button
                      type="button"
                      className="outline-button"
                      disabled={expandedIds.length === 0}
                      onClick={() => setExpandedIds([])}
                    >
                      全部折叠
                    </button>
                  </div>
                </div>
                <SortableEditor key={section} onMove={move}>
                  <ol className="editor-list">
                    {items.map((item, index) => {
                      const expanded = expandedIds.includes(item.id);
                      const label =
                        ("title" in item ? item.title : item.company) ||
                        "未命名条目";
                      return (
                        <EditorItem
                          key={item.id}
                          id={item.id}
                          label={label}
                          index={index}
                          count={items.length}
                          busy={busy}
                          expanded={expanded}
                          onMove={move}
                          onToggle={() =>
                            setExpandedIds(
                              expanded
                                ? expandedIds.filter((id) => id !== item.id)
                                : [...expandedIds, item.id],
                            )
                          }
                        >
                          <div className="editor-grid">
                            {fields[section].map((f) =>
                              field(
                                f,
                                item as unknown as Record<string, unknown>,
                                index,
                              ),
                            )}
                          </div>
                          <button
                            type="button"
                            className="delete-button"
                            aria-expanded={removeId === item.id}
                            onClick={() =>
                              setRemoveId(removeId === item.id ? null : item.id)
                            }
                          >
                            <Icon name="trash" size={14} /> 删除
                          </button>
                          {removeId === item.id && (
                            <div className="delete-confirm" role="alert">
                              <span>删除此条目？保存或发布后生效。</span>
                              <button
                                type="button"
                                onClick={() => remove(item.id)}
                              >
                                确认删除
                              </button>
                              <button
                                type="button"
                                onClick={() => setRemoveId(null)}
                              >
                                取消
                              </button>
                            </div>
                          )}
                        </EditorItem>
                      );
                    })}
                  </ol>
                </SortableEditor>
              </>
            ) : (
              <div className="editor-empty">
                <span>
                  <Icon name="plus" size={40} />
                </span>
                <h2>这里，留给下一个故事。</h2>
                <p>点击「添加条目」开始创建内容。</p>
                <button className="solid-button" onClick={add}>
                  添加第一个条目
                </button>
              </div>
            )}
          </fieldset>
          <footer className="admin-footer">
            最近发布：
            {publishedAt
              ? new Date(publishedAt).toLocaleString("zh-CN")
              : "尚未发布"}
            <span>内容保存在服务器数据库中</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
