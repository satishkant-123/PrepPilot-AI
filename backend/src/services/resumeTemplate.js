import { escapeHtml } from "../utils/sanitize.js";

function safeUrl(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  return /^https?:\/\/.+/i.test(value) ? value : "";
}

function renderLink(label, url) {
  const safe = safeUrl(url);
  if (!safe) return "";
  return `<a href="${escapeHtml(safe)}">${escapeHtml(label)}</a>`;
}

function buildContactItems(contact = {}) {
  const items = [];
  if (contact.location) items.push(`<span>${escapeHtml(contact.location)}</span>`);
  if (contact.email) items.push(`<span>${escapeHtml(contact.email)}</span>`);
  if (contact.phone) items.push(`<span>${escapeHtml(contact.phone)}</span>`);
  if (safeUrl(contact.linkedin)) items.push(renderLink("LinkedIn", contact.linkedin));
  if (safeUrl(contact.github)) items.push(renderLink("GitHub", contact.github));
  if (safeUrl(contact.portfolio)) items.push(renderLink("Portfolio", contact.portfolio));
  return items;
}

function renderSkills(skills = []) {
  const valid = skills.filter((g) => g?.category && Array.isArray(g.items) && g.items.length > 0);
  if (valid.length === 0) return "";
  return `
    <section class="section">
      <h2>Technical Skills</h2>
      <ul class="skills-list">
        ${valid
          .map(
            (group) =>
              `<li><strong>${escapeHtml(group.category)}:</strong> ${escapeHtml(
                group.items.join(", ")
              )}</li>`
          )
          .join("")}
      </ul>
    </section>`;
}

function renderExperience(experience = []) {
  if (!experience.length) return "";
  return `
    <section class="section">
      <h2>Work Experience</h2>
      ${experience
        .map(
          (item) => `
        <article class="entry">
          <div class="entry-header">
            <div class="entry-title">${escapeHtml(item.role)}</div>
            <div class="entry-meta">${escapeHtml(item.period)}</div>
          </div>
          <div class="entry-subtitle">
            <span>${escapeHtml(item.company)}</span>
            ${item.location ? `<span> · ${escapeHtml(item.location)}</span>` : ""}
          </div>
          ${
            item.highlights?.length
              ? `<ul class="bullets">${item.highlights
                  .map((h) => `<li>${escapeHtml(h)}</li>`)
                  .join("")}</ul>`
              : ""
          }
        </article>`
        )
        .join("")}
    </section>`;
}

function renderProjects(projects = []) {
  if (!projects.length) return "";
  return `
    <section class="section">
      <h2>Projects</h2>
      ${projects
        .map(
          (proj) => `
        <article class="entry">
          <div class="entry-header">
            <div class="entry-title">
              ${escapeHtml(proj.name)}
              ${
                proj.techStack?.length
                  ? `<span class="tech-tag"> — ${escapeHtml(proj.techStack.join(", "))}</span>`
                  : ""
              }
            </div>
            ${safeUrl(proj.link) ? `<div class="entry-meta">${renderLink("Link", proj.link)}</div>` : ""}
          </div>
          ${
            proj.highlights?.length
              ? `<ul class="bullets">${proj.highlights
                  .map((h) => `<li>${escapeHtml(h)}</li>`)
                  .join("")}</ul>`
              : ""
          }
        </article>`
        )
        .join("")}
    </section>`;
}

function renderEducation(education = []) {
  if (!education.length) return "";
  return `
    <section class="section">
      <h2>Education</h2>
      ${education
        .map(
          (edu) => `
        <article class="entry">
          <div class="entry-header">
            <div class="entry-title">${escapeHtml(edu.institution)}</div>
            <div class="entry-meta">${escapeHtml(edu.period)}</div>
          </div>
          <div class="entry-subtitle">
            ${escapeHtml([edu.degree, edu.field].filter(Boolean).join(" — "))}
          </div>
          ${edu.details ? `<p class="entry-note">${escapeHtml(edu.details)}</p>` : ""}
        </article>`
        )
        .join("")}
    </section>`;
}

function renderCertifications(certifications = []) {
  if (!certifications.length) return "";
  return `
    <section class="section">
      <h2>Certifications</h2>
      <ul class="bullets">
        ${certifications
          .map((cert) => {
            const meta = [cert.issuer, cert.year].filter(Boolean).join(", ");
            return `<li><strong>${escapeHtml(cert.name)}</strong>${
              meta ? ` — ${escapeHtml(meta)}` : ""
            }</li>`;
          })
          .join("")}
      </ul>
    </section>`;
}

function renderAchievements(achievements = []) {
  if (!achievements.length) return "";
  return `
    <section class="section">
      <h2>Achievements</h2>
      <ul class="bullets">
        ${achievements.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
      </ul>
    </section>`;
}

const MODERN_CSS = `
  @page { size: A4; margin: 14mm 15mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
    font-size: 9.8pt;
    line-height: 1.42;
    color: #0f172a;
    background: #ffffff;
  }
  .header {
    border-bottom: 2.5px solid #4f46e5;
    padding-bottom: 10px;
    margin-bottom: 14px;
  }
  .name {
    font-size: 20pt;
    font-weight: 700;
    letter-spacing: -0.3px;
    color: #0f172a;
  }
  .contact {
    margin-top: 5px;
    font-size: 8.8pt;
    color: #475569;
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
  }
  .contact a { color: #4338ca; text-decoration: none; }
  .section { margin-bottom: 13px; }
  .section h2 {
    font-size: 10pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.7px;
    color: #4338ca;
    border-bottom: 1px solid #cbd5e1;
    padding-bottom: 3px;
    margin-bottom: 7px;
  }
  .summary { color: #1e293b; text-align: left; }
  .skills-list { list-style: none; display: grid; gap: 3px; }
  .skills-list li { color: #1e293b; }
  .entry { margin-bottom: 9px; break-inside: avoid; page-break-inside: avoid; }
  .entry-header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
  }
  .entry-title { font-weight: 700; font-size: 9.8pt; color: #0f172a; }
  .tech-tag { font-weight: 400; color: #475569; font-size: 9pt; }
  .entry-meta { font-size: 8.7pt; color: #475569; white-space: nowrap; }
  .entry-meta a { color: #4338ca; text-decoration: none; }
  .entry-subtitle { font-size: 9.2pt; color: #334155; font-style: italic; margin-top: 1px; }
  .entry-note { font-size: 9pt; color: #334155; margin-top: 2px; }
  .bullets { margin-top: 3px; padding-left: 16px; display: grid; gap: 2px; }
  .bullets li { color: #1e293b; }
`;

const CLASSIC_CSS = `
  @page { size: A4; margin: 16mm 17mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: Georgia, "Times New Roman", Times, serif;
    font-size: 10pt;
    line-height: 1.44;
    color: #111827;
    background: #ffffff;
  }
  .header {
    text-align: center;
    border-bottom: 1.5px solid #111827;
    padding-bottom: 10px;
    margin-bottom: 14px;
  }
  .name {
    font-size: 19pt;
    font-weight: 700;
    letter-spacing: 0.6px;
    text-transform: uppercase;
    color: #111827;
  }
  .contact {
    margin-top: 5px;
    font-size: 9pt;
    color: #374151;
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 4px 10px;
  }
  .contact span + span::before,
  .contact a::before { content: "• "; color: #6b7280; }
  .contact span:first-child::before { content: ""; }
  .contact a { color: #111827; text-decoration: underline; }
  .section { margin-bottom: 13px; }
  .section h2 {
    font-size: 10.5pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    color: #111827;
    border-bottom: 1px solid #9ca3af;
    padding-bottom: 2px;
    margin-bottom: 7px;
  }
  .summary { color: #1f2937; text-align: justify; }
  .skills-list { list-style: none; display: grid; gap: 3px; }
  .entry { margin-bottom: 9px; break-inside: avoid; page-break-inside: avoid; }
  .entry-header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
  }
  .entry-title { font-weight: 700; font-size: 10pt; color: #111827; }
  .tech-tag { font-weight: 400; font-style: italic; font-size: 9.2pt; color: #374151; }
  .entry-meta { font-size: 9pt; color: #374151; white-space: nowrap; }
  .entry-meta a { color: #111827; }
  .entry-subtitle { font-size: 9.5pt; font-style: italic; color: #374151; margin-top: 1px; }
  .entry-note { font-size: 9.2pt; color: #374151; margin-top: 2px; }
  .bullets { margin-top: 3px; padding-left: 18px; display: grid; gap: 2px; }
`;

/**
 * Renders validated structured resume JSON into a trusted, self-contained,
 * fully HTML-escaped A4 HTML document with zero external requests and zero JS.
 */
export function renderResumeHtml(content, template = "modern") {
  const safeTemplate = template === "classic" ? "classic" : "modern";
  const css = safeTemplate === "classic" ? CLASSIC_CSS : MODERN_CSS;
  const contact = content?.contact ?? {};
  const displayName = contact.fullName || "Candidate Resume";
  const contactItems = buildContactItems(contact);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(displayName)}</title>
    <style>${css}</style>
  </head>
  <body>
    <header class="header">
      <h1 class="name">${escapeHtml(displayName)}</h1>
      ${contactItems.length ? `<div class="contact">${contactItems.join("")}</div>` : ""}
    </header>
    <main>
      ${
        content?.summary
          ? `<section class="section"><h2>Professional Summary</h2><p class="summary">${escapeHtml(
              content.summary
            )}</p></section>`
          : ""
      }
      ${renderSkills(content?.technicalSkills)}
      ${renderExperience(content?.workExperience)}
      ${renderProjects(content?.projects)}
      ${renderEducation(content?.education)}
      ${renderCertifications(content?.certifications)}
      ${renderAchievements(content?.achievements)}
    </main>
  </body>
</html>`;
}
