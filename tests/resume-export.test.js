import { test } from "node:test";
import assert from "node:assert/strict";
import { buildResumeView, resumeMarkdown } from "../src/resume-export.ts";
import { seed } from "../server/content.js";

test("Markdown follows standard resume order with header links, project links, and education split", () => {
  const content = structuredClone(seed);
  content.profile.name = "测试用户";
  content.profile.phone = "138-0000-0000";
  content.profile.resumeSummary = "10 年全栈与 Agent 工程经验。";
  content.profile.websiteUrl = "https://example.com/";
  content.profile.github = "https://github.com/example";
  content.projects[0].coverUrl = "/uploads/project.png";
  content.projects[0].link = "https://demo.example.com/";
  const markdown = resumeMarkdown(content, "https://studio.example/resume");
  for (const expected of [
    "# 测试用户",
    "示例简历",
    "138\\-0000\\-0000",
    "10 年全栈与 Agent 工程经验。",
    "## 个人简介",
    "## 核心技能",
    "## 工作经历",
    "## 代表项目",
    "## 教育背景",
    content.experiences[0].company,
    content.skills[0].title,
    "https://studio.example/uploads/project.png",
    "[访问项目](<https://demo.example.com/>)",
    "[个人网站](<https://example.com/>)",
    "[GitHub](<https://github.com/example>)",
  ]) {
    assert.ok(markdown.includes(expected), `Missing ${expected}`);
  }
  const linksIndex = markdown.indexOf("[个人网站]");
  const summaryIndex = markdown.indexOf("## 个人简介");
  const skillsIndex = markdown.indexOf("## 核心技能");
  const expIndex = markdown.indexOf("## 工作经历");
  const projectsIndex = markdown.indexOf("## 代表项目");
  const eduIndex = markdown.indexOf("## 教育背景");
  assert.ok(linksIndex < summaryIndex);
  assert.ok(summaryIndex < skillsIndex);
  assert.ok(skillsIndex < expIndex);
  assert.ok(expIndex < projectsIndex);
  assert.ok(projectsIndex < eduIndex);

  content.profile.demo = false;
  content.profile.email = "";
  content.profile.phone = "";
  content.profile.websiteUrl = "";
  content.profile.github = "";
  content.profile.about = "";
  content.profile.resumeSummary = "";
  content.projects = [];
  content.experiences = [];
  content.skills = [];
  const minimal = resumeMarkdown(content, "https://studio.example/resume");
  assert.ok(!minimal.includes("示例简历"));
  assert.ok(!minimal.includes("个人网站"));
  assert.ok(!minimal.includes("GitHub"));
  assert.ok(!minimal.includes("## "));
  assert.ok(!minimal.includes("undefined"));
});

test("Resume config controls section order, visibility, project filtering, images, and legacy education", () => {
  const content = structuredClone(seed);
  content.projects[0].coverUrl = "/uploads/project.png";
  content.projects[1].showInResume = false;
  content.experiences.push({
    id: "e-education",
    company: "旧版大学",
    position: "软件工程",
    period: "2015 — 2019",
    summary: "",
  });
  content.resume = {
    sections: [
      { id: "projects", visible: true },
      { id: "experiences", visible: true },
      { id: "education", visible: true },
      { id: "skills", visible: false },
      { id: "summary", visible: false },
    ],
    showProjectImages: false,
    showAvailability: false,
  };
  const view = buildResumeView(content);
  assert.deepEqual(view.sections, ["projects", "experiences", "education"]);
  assert.ok(view.educations.some((x) => x.id === "e-education"));
  assert.ok(!view.projects.some((x) => x.id === content.projects[1].id));

  const markdown = resumeMarkdown(content, "https://studio.example/resume");
  assert.ok(markdown.indexOf("## 代表项目") < markdown.indexOf("## 工作经历"));
  assert.ok(!markdown.includes("## 核心技能"));
  assert.ok(!markdown.includes("## 个人简介"));
  assert.ok(!markdown.includes("/uploads/project.png"));
  assert.ok(!markdown.includes(content.profile.availability));
  assert.ok(!markdown.includes(content.projects[1].title));
});

test("Markdown preserves literal special characters and multiline text", () => {
  const content = structuredClone(seed);
  content.profile.name = "A *B* [C]";
  content.profile.about = "<script>alert(1)</script>\n# 标题\n- 列表 & 更多";
  const markdown = resumeMarkdown(content, "https://studio.example/resume");
  assert.ok(markdown.startsWith("# A \\*B\\* \\[C\\]"));
  assert.ok(markdown.includes("&lt;script&gt;alert\\(1\\)&lt;/script&gt;"));
  assert.ok(markdown.includes("\n\\# 标题\n\\- 列表 &amp; 更多"));
});
