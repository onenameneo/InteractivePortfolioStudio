import type {
  Content,
  Experience,
  ExperienceKind,
  Project,
  ResumeConfig,
  ResumeSectionConfig,
  ResumeSectionId,
} from "./types";

export const RESUME_SECTION_META: ReadonlyArray<{
  id: ResumeSectionId;
  label: string;
  hint: string;
}> = [
  {
    id: "summary",
    label: "个人简介",
    hint: "优先使用「简历个人简介」，留空时自动回退到「关于我」。",
  },
  {
    id: "skills",
    label: "核心技能",
    hint: "按能力分组展示核心技术栈，便于面试官快速核对关键词。",
  },
  {
    id: "experiences",
    label: "工作经历",
    hint: "仅包含类型为「工作经历」的条目。",
  },
  {
    id: "projects",
    label: "代表项目",
    hint: "仅包含开启「在简历中显示」的项目条目。",
  },
  {
    id: "education",
    label: "教育背景",
    hint: "仅包含类型为「教育背景」的条目。",
  },
];

export const DEFAULT_RESUME_CONFIG: ResumeConfig = {
  sections: RESUME_SECTION_META.map((item) => ({
    id: item.id,
    visible: true,
  })),
  showProjectImages: true,
  showAvailability: true,
};

export function experienceKind(experience: Pick<Experience, "id" | "kind">): ExperienceKind {
  if (experience.kind === "work" || experience.kind === "education")
    return experience.kind;
  return experience.id === "e-education" ? "education" : "work";
}

export function projectShownInResume(project: Pick<Project, "showInResume">): boolean {
  return project.showInResume !== false;
}

export function normalizeResumeConfig(resume?: Partial<ResumeConfig>): ResumeConfig {
  const validIds = new Set<ResumeSectionId>(
    RESUME_SECTION_META.map((item) => item.id),
  );
  const seen = new Set<ResumeSectionId>();
  const sections: ResumeSectionConfig[] = [];
  for (const entry of resume?.sections ?? []) {
    if (!entry || !validIds.has(entry.id) || seen.has(entry.id)) continue;
    seen.add(entry.id);
    sections.push({ id: entry.id, visible: Boolean(entry.visible) });
  }
  for (const item of RESUME_SECTION_META) {
    if (!seen.has(item.id)) sections.push({ id: item.id, visible: true });
  }
  return {
    sections,
    showProjectImages: resume?.showProjectImages ?? true,
    showAvailability: resume?.showAvailability ?? true,
  };
}

export function buildResumeView(content: Content) {
  const config = normalizeResumeConfig(content.resume);
  const summary = (content.profile.resumeSummary || content.profile.about || "").trim();
  const skills = content.skills;
  const workExperiences = content.experiences.filter(
    (item) => experienceKind(item) === "work",
  );
  const educations = content.experiences.filter(
    (item) => experienceKind(item) === "education",
  );
  const projects = content.projects.filter(projectShownInResume);
  const hasData: Record<ResumeSectionId, boolean> = {
    summary: Boolean(summary),
    skills: skills.length > 0,
    experiences: workExperiences.length > 0,
    projects: projects.length > 0,
    education: educations.length > 0,
  };
  const sections = config.sections
    .filter((entry) => entry.visible && hasData[entry.id])
    .map((entry) => entry.id);

  return {
    config,
    summary,
    skills,
    workExperiences,
    educations,
    projects,
    sections,
  };
}

function text(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/[\\`*_{}\[\]()#+\-.!|]/g, "\\$&");
}

function joinParts(parts: Array<string | undefined>) {
  return parts
    .map((part) => (part || "").trim())
    .filter(Boolean)
    .join(" · ");
}

export function resumeMarkdown(content: Content, baseUrl: string) {
  const { profile: p } = content;
  const view = buildResumeView(content);
  const link = (label: string, url: string) =>
    `[${text(label)}](<${new URL(url, baseUrl).href}>)`;

  const metaLine = joinParts([
    p.role,
    p.location,
    view.config.showAvailability ? p.availability : "",
  ]);
  const contactLine = joinParts([p.email, p.phone]);
  const externalLinks = [
    p.websiteUrl ? link("个人网站", p.websiteUrl) : "",
    p.github ? link("GitHub", p.github) : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const sectionBlocks: Record<ResumeSectionId, string[]> = {
    summary: ["## 个人简介", text(view.summary)],
    skills: [
      "## 核心技能",
      ...view.skills.map((x) => `**${text(x.title)}** — ${text(x.items)}`),
    ],
    experiences: [
      "## 工作经历",
      ...view.workExperiences.flatMap((x) => [
        `### ${text(joinParts([x.company, x.position]))}`,
        x.period ? text(x.period) : "",
        x.summary ? text(x.summary) : "",
      ]),
    ],
    projects: [
      "## 代表项目",
      ...view.projects.flatMap((x) => [
        `### ${text(x.title)}${x.year ? ` ${text(x.year)}` : ""}`,
        joinParts([x.role, x.stack]) ? text(joinParts([x.role, x.stack])) : "",
        x.link ? link("访问项目", x.link) : "",
        x.description ? text(x.description) : "",
        view.config.showProjectImages && x.coverUrl
          ? `!${link(`${x.title}项目图片`, x.coverUrl)}`
          : "",
        x.result ? text(x.result) : "",
      ]),
    ],
    education: [
      "## 教育背景",
      ...view.educations.flatMap((x) => [
        `### ${text(joinParts([x.company, x.position]))}`,
        x.period ? text(x.period) : "",
        x.summary ? text(x.summary) : "",
      ]),
    ],
  };

  return (
    [
      `# ${text(p.name)}`,
      p.demo ? "示例简历 · 经历和项目信息待本人替换" : "",
      metaLine ? text(metaLine) : "",
      contactLine ? text(contactLine) : "",
      externalLinks,
      ...view.sections.flatMap((id) => sectionBlocks[id]),
    ]
      .filter(Boolean)
      .join("\n\n") + "\n"
  );
}
