import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ConfirmModal } from "../components/common/ConfirmModal";
import { listInterviewReports } from "../services/interview.service";
import {
  downloadTailoredResumePdf,
  generateTailoredResume,
  getResumePreviewUrl,
  getTailoredResume,
  updateTailoredResume,
} from "../services/resume.service";
import { extractApiError } from "../utils/errors";

function emptyContent() {
  return {
    contact: {
      fullName: "",
      email: "",
      phone: "",
      location: "",
      linkedin: "",
      github: "",
      portfolio: "",
    },
    summary: "",
    technicalSkills: [],
    workExperience: [],
    projects: [],
    education: [],
    certifications: [],
    achievements: [],
  };
}

function normalizeContent(raw) {
  const base = emptyContent();
  return {
    contact: { ...base.contact, ...(raw?.contact ?? {}) },
    summary: raw?.summary ?? "",
    technicalSkills: Array.isArray(raw?.technicalSkills) ? raw.technicalSkills : [],
    workExperience: Array.isArray(raw?.workExperience) ? raw.workExperience : [],
    projects: Array.isArray(raw?.projects) ? raw.projects : [],
    education: Array.isArray(raw?.education) ? raw.education : [],
    certifications: Array.isArray(raw?.certifications) ? raw.certifications : [],
    achievements: Array.isArray(raw?.achievements) ? raw.achievements : [],
  };
}

const CONTACT_FIELDS = [
  { key: "fullName", label: "Full Name" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "location", label: "Location" },
  { key: "linkedin", label: "LinkedIn URL (https://...)" },
  { key: "github", label: "GitHub URL (https://...)" },
  { key: "portfolio", label: "Portfolio URL (https://...)" },
];

export function ResumeBuilderPage() {
  const { reportId: routeReportId } = useParams();
  const navigate = useNavigate();

  const activeReportIdRef = useRef(routeReportId || "");
  const operationTokenRef = useRef(0);

  const [reports, setReports] = useState([]);
  const [selectedReportId, setSelectedReportId] = useState(routeReportId || "");
  const [loadingReports, setLoadingReports] = useState(true);

  const [resumeExists, setResumeExists] = useState(false);
  const [loadingResume, setLoadingResume] = useState(false);
  const [template, setTemplate] = useState("modern");
  const [content, setContent] = useState(emptyContent());
  const [dirty, setDirty] = useState(false);
  const [previewVersion, setPreviewVersion] = useState(1);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingReportSwitch, setPendingReportSwitch] = useState(null);
  const [showRegenerateConfirm, setShowRegenerateConfirm] = useState(false);

  const isBusy = loadingResume || generating || saving || downloading;

  useEffect(() => {
    activeReportIdRef.current = selectedReportId;
  }, [selectedReportId]);

  useEffect(() => {
    let active = true;
    async function fetchReports() {
      try {
        const data = await listInterviewReports({ page: 1, limit: 50, sortBy: "newest" });
        if (!active) return;
        const list = data.reports ?? [];
        setReports(list);
        if (!routeReportId && list.length > 0) setSelectedReportId(list[0]._id);
      } catch (err) {
        if (active) setError(extractApiError(err, "Unable to load interview reports.").message);
      } finally {
        if (active) setLoadingReports(false);
      }
    }
    fetchReports();
    return () => {
      active = false;
    };
  }, [routeReportId]);

  useEffect(() => {
    if (routeReportId) setSelectedReportId(routeReportId);
  }, [routeReportId]);

  useEffect(() => {
    if (!selectedReportId) {
      setResumeExists(false);
      setContent(emptyContent());
      setDirty(false);
      return;
    }

    const requestReportId = selectedReportId;
    const requestToken = ++operationTokenRef.current;

    async function loadResume() {
      setLoadingResume(true);
      setError("");
      setNotice("");
      try {
        const existing = await getTailoredResume(requestReportId);
        if (
          activeReportIdRef.current !== requestReportId ||
          operationTokenRef.current !== requestToken
        ) {
          return;
        }
        if (existing) {
          setResumeExists(true);
          setTemplate(existing.template || "modern");
          setContent(normalizeContent(existing.content));
          setPreviewVersion((v) => v + 1);
        } else {
          setResumeExists(false);
          setContent(emptyContent());
        }
        setDirty(false);
      } catch (err) {
        if (
          activeReportIdRef.current === requestReportId &&
          operationTokenRef.current === requestToken
        ) {
          setError(extractApiError(err, "Unable to load tailored resume.").message);
        }
      } finally {
        if (
          activeReportIdRef.current === requestReportId &&
          operationTokenRef.current === requestToken
        ) {
          setLoadingResume(false);
        }
      }
    }
    loadResume();
  }, [selectedReportId]);

  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function markDirty(updater) {
    if (isBusy) return;
    setContent((prev) => updater(prev));
    setDirty(true);
    setNotice("");
  }

  function handleSelectReport(nextId) {
    if (isBusy || nextId === selectedReportId) return;
    if (dirty) {
      setPendingReportSwitch(nextId);
      return;
    }
    setSelectedReportId(nextId);
    navigate(`/reports/${nextId}/resume`, { replace: true });
  }

  async function runGenerate(forceRegenerate = false) {
    if (!selectedReportId || isBusy) return;
    const targetReportId = selectedReportId;
    const requestToken = ++operationTokenRef.current;

    setGenerating(true);
    setError("");
    setNotice("");
    try {
      const data = await generateTailoredResume(targetReportId, {
        template,
        contact: content.contact,
        forceRegenerate,
      });
      if (
        activeReportIdRef.current !== targetReportId ||
        operationTokenRef.current !== requestToken
      ) {
        return;
      }
      setResumeExists(true);
      setTemplate(data.resume.template || template);
      setContent(normalizeContent(data.resume.content));
      setDirty(false);
      setPreviewVersion((v) => v + 1);
      setNotice(
        data.reused
          ? "Loaded your existing tailored resume."
          : "Tailored resume generated. Review all facts before exporting."
      );
    } catch (err) {
      if (
        activeReportIdRef.current === targetReportId &&
        operationTokenRef.current === requestToken
      ) {
        setError(extractApiError(err, "Failed to generate tailored resume.").message);
      }
    } finally {
      if (operationTokenRef.current === requestToken) {
        setGenerating(false);
      }
    }
  }

  async function handleSave() {
    if (!selectedReportId || !resumeExists || isBusy) return;
    const targetReportId = selectedReportId;
    const requestToken = ++operationTokenRef.current;

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await updateTailoredResume(targetReportId, { template, content });
      if (
        activeReportIdRef.current !== targetReportId ||
        operationTokenRef.current !== requestToken
      ) {
        return;
      }
      setContent(normalizeContent(updated.content));
      setTemplate(updated.template || template);
      setDirty(false);
      setPreviewVersion((v) => v + 1);
      setNotice("Changes saved and preview updated.");
    } catch (err) {
      if (
        activeReportIdRef.current === targetReportId &&
        operationTokenRef.current === requestToken
      ) {
        setError(extractApiError(err, "Unable to save resume edits.").message);
      }
    } finally {
      if (operationTokenRef.current === requestToken) {
        setSaving(false);
      }
    }
  }

  async function handleDownloadPdf() {
    if (!selectedReportId || !resumeExists || isBusy) return;
    const targetReportId = selectedReportId;
    const requestToken = ++operationTokenRef.current;

    setDownloading(true);
    setError("");
    try {
      if (dirty) {
        await updateTailoredResume(targetReportId, { template, content });
        if (
          activeReportIdRef.current !== targetReportId ||
          operationTokenRef.current !== requestToken
        ) {
          return;
        }
        setDirty(false);
        setPreviewVersion((v) => v + 1);
      }
      const filename = await downloadTailoredResumePdf(targetReportId, template);
      if (
        activeReportIdRef.current === targetReportId &&
        operationTokenRef.current === requestToken
      ) {
        setNotice(`Downloaded ${filename}`);
      }
    } catch (err) {
      if (
        activeReportIdRef.current === targetReportId &&
        operationTokenRef.current === requestToken
      ) {
        setError(extractApiError(err, "PDF export failed. Please try again.").message);
      }
    } finally {
      if (operationTokenRef.current === requestToken) {
        setDownloading(false);
      }
    }
  }

  if (loadingReports) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center text-sm text-[var(--pp-muted)]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[var(--pp-primary)]" aria-hidden="true" />
        Loading resume builder...
      </div>
    );
  }

  if (reports.length === 0) {
    return (
      <div className="mx-auto max-w-lg pp-card p-10 text-center space-y-3">
        <FileText className="mx-auto h-7 w-7 text-[var(--pp-primary)]" aria-hidden="true" />
        <h1 className="text-base font-semibold text-[var(--pp-ink)]">No interview reports yet</h1>
        <p className="text-sm text-[var(--pp-muted)]">
          Create an interview report first so you can generate a tailored resume for that role.
        </p>
        <div className="pt-2">
          <Link to="/analyze" className="pp-btn-primary">
            New Analysis
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--pp-ink)]">
            Resume Builder
          </h1>
          <p className="text-sm text-[var(--pp-muted)]">
            Edit sections, pick a Modern or Classic A4 layout, and export a selectable PDF. Contact
            details remain local and are not sent to Gemini.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select interview report"
            disabled={isBusy}
            value={selectedReportId}
            onChange={(e) => handleSelectReport(e.target.value)}
            className="pp-input w-auto max-w-xs py-2"
          >
            {reports.map((rep) => (
              <option key={rep._id} value={rep._id}>
                {rep.targetRole || rep.title}
                {rep.company ? ` — ${rep.company}` : ""}
              </option>
            ))}
          </select>

          {resumeExists && (
            <>
              <button
                type="button"
                onClick={handleSave}
                disabled={isBusy || !dirty}
                className="pp-btn-secondary py-2"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-4 w-4" aria-hidden="true" />
                )}
                Save
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isBusy}
                className="pp-btn-primary py-2"
              >
                {downloading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                Download PDF
              </button>
            </>
          )}
        </div>
      </header>

      {error && (
        <div role="alert" className="pp-badge-danger flex items-start gap-2.5 rounded-lg px-4 py-3 text-sm">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="pp-badge-success flex items-start gap-2.5 rounded-lg px-4 py-3 text-sm">
          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {loadingResume && (
        <div className="pp-card flex items-center justify-center py-12 text-sm text-[var(--pp-muted)]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[var(--pp-primary)]" aria-hidden="true" />
          Loading tailored resume...
        </div>
      )}

      {!loadingResume && !resumeExists && (
        <section className="pp-card p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="text-base font-semibold text-[var(--pp-ink)]">
              Generate a tailored draft
            </h2>
            <p className="text-sm text-[var(--pp-muted)]">
              Gemini organizes and refines wording using only the facts stored in your report. Enter
              contact details below to populate your PDF locally.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CONTACT_FIELDS.slice(0, 6).map(({ key, label }) => (
              <input
                key={key}
                type="text"
                disabled={isBusy}
                aria-label={label}
                placeholder={label}
                value={content.contact[key]}
                onChange={(e) =>
                  setContent((prev) => ({
                    ...prev,
                    contact: { ...prev.contact, [key]: e.target.value },
                  }))
                }
                className="pp-input"
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[var(--pp-border)]">
            {["modern", "classic"].map((tpl) => (
              <button
                key={tpl}
                type="button"
                disabled={isBusy}
                onClick={() => setTemplate(tpl)}
                className={`rounded-lg border px-4 py-2 text-sm font-medium capitalize transition cursor-pointer disabled:opacity-50 ${
                  template === tpl
                    ? "border-[var(--pp-primary)] bg-[var(--pp-accent)] text-[var(--pp-primary)]"
                    : "border-[var(--pp-border)] bg-[var(--pp-surface)] text-[var(--pp-muted)] hover:text-[var(--pp-ink)]"
                }`}
              >
                {tpl} Template
              </button>
            ))}

            <button
              type="button"
              onClick={() => runGenerate(false)}
              disabled={isBusy}
              className="pp-btn-primary ml-auto"
            >
              {generating && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {generating ? "Generating..." : "Generate Tailored Resume"}
            </button>
          </div>
        </section>
      )}

      {!loadingResume && resumeExists && (
        <div className="grid gap-6 xl:grid-cols-12">
          <div className="xl:col-span-6 space-y-4">
            <div className="pp-card p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                {["modern", "classic"].map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setTemplate(tpl);
                      setDirty(true);
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize transition cursor-pointer disabled:opacity-50 ${
                      template === tpl
                        ? "border-[var(--pp-primary)] bg-[var(--pp-accent)] text-[var(--pp-primary)]"
                        : "border-[var(--pp-border)] text-[var(--pp-muted)] hover:text-[var(--pp-ink)]"
                    }`}
                  >
                    {tpl}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowRegenerateConfirm(true)}
                disabled={isBusy}
                className="pp-btn-secondary py-1.5 px-3 text-xs"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${generating ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                Regenerate
              </button>
            </div>

            <section className="pp-card p-4 space-y-3">
              <h2 className="text-sm font-semibold text-[var(--pp-ink)]">
                Contact Details (Local Only)
              </h2>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {CONTACT_FIELDS.map(({ key, label }) => (
                  <input
                    key={key}
                    type="text"
                    disabled={isBusy}
                    aria-label={label}
                    placeholder={label}
                    value={content.contact[key]}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        contact: { ...prev.contact, [key]: e.target.value },
                      }))
                    }
                    className="pp-input"
                  />
                ))}
              </div>
            </section>

            <section className="pp-card p-4 space-y-2">
              <h2 className="text-sm font-semibold text-[var(--pp-ink)]">Professional Summary</h2>
              <textarea
                rows={4}
                disabled={isBusy}
                aria-label="Professional summary"
                value={content.summary}
                onChange={(e) => markDirty((prev) => ({ ...prev, summary: e.target.value }))}
                className="pp-input resize-y"
              />
            </section>

            <section className="pp-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--pp-ink)]">Technical Skills</h2>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    markDirty((prev) => ({
                      ...prev,
                      technicalSkills: [...prev.technicalSkills, { category: "Skills", items: [] }],
                    }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--pp-primary)] hover:underline cursor-pointer disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add group
                </button>
              </div>
              {content.technicalSkills.map((group, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-12 items-center">
                  <input
                    className="pp-input sm:col-span-4"
                    disabled={isBusy}
                    placeholder="Category"
                    value={group.category}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        technicalSkills: prev.technicalSkills.map((g, i) =>
                          i === idx ? { ...g, category: e.target.value } : g
                        ),
                      }))
                    }
                  />
                  <input
                    className="pp-input sm:col-span-7"
                    disabled={isBusy}
                    placeholder="Comma-separated skills"
                    value={(group.items ?? []).join(", ")}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        technicalSkills: prev.technicalSkills.map((g, i) =>
                          i === idx
                            ? {
                                ...g,
                                items: e.target.value
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              }
                            : g
                        ),
                      }))
                    }
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    aria-label="Remove skill group"
                    onClick={() =>
                      markDirty((prev) => ({
                        ...prev,
                        technicalSkills: prev.technicalSkills.filter((_, i) => i !== idx),
                      }))
                    }
                    className="text-[var(--pp-danger-text)] hover:bg-[var(--pp-danger-soft)] rounded-md p-1.5 justify-self-end cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </section>

            <section className="pp-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--pp-ink)]">Work Experience</h2>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    markDirty((prev) => ({
                      ...prev,
                      workExperience: [
                        ...prev.workExperience,
                        { company: "", role: "", location: "", period: "", highlights: [] },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--pp-primary)] hover:underline cursor-pointer disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add role
                </button>
              </div>
              {content.workExperience.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-[var(--pp-border)] bg-[var(--pp-surface-alt)] p-3 space-y-2"
                >
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      className="pp-input"
                      disabled={isBusy}
                      placeholder="Role"
                      value={item.role}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          workExperience: prev.workExperience.map((w, i) =>
                            i === idx ? { ...w, role: e.target.value } : w
                          ),
                        }))
                      }
                    />
                    <input
                      className="pp-input"
                      disabled={isBusy}
                      placeholder="Company"
                      value={item.company}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          workExperience: prev.workExperience.map((w, i) =>
                            i === idx ? { ...w, company: e.target.value } : w
                          ),
                        }))
                      }
                    />
                    <input
                      className="pp-input"
                      disabled={isBusy}
                      placeholder="Period"
                      value={item.period}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          workExperience: prev.workExperience.map((w, i) =>
                            i === idx ? { ...w, period: e.target.value } : w
                          ),
                        }))
                      }
                    />
                    <input
                      className="pp-input"
                      disabled={isBusy}
                      placeholder="Location"
                      value={item.location}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          workExperience: prev.workExperience.map((w, i) =>
                            i === idx ? { ...w, location: e.target.value } : w
                          ),
                        }))
                      }
                    />
                  </div>
                  <textarea
                    rows={3}
                    disabled={isBusy}
                    className="pp-input resize-y"
                    placeholder="One bullet point per line"
                    value={(item.highlights ?? []).join("\n")}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        workExperience: prev.workExperience.map((w, i) =>
                          i === idx
                            ? {
                                ...w,
                                highlights: e.target.value
                                  .split("\n")
                                  .map((line) => line.trim())
                                  .filter(Boolean),
                              }
                            : w
                        ),
                      }))
                    }
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      markDirty((prev) => ({
                        ...prev,
                        workExperience: prev.workExperience.filter((_, i) => i !== idx),
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--pp-danger-text)] hover:underline cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove role
                  </button>
                </div>
              ))}
            </section>

            <section className="pp-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--pp-ink)]">Projects</h2>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    markDirty((prev) => ({
                      ...prev,
                      projects: [
                        ...prev.projects,
                        { name: "", techStack: [], link: "", highlights: [] },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--pp-primary)] hover:underline cursor-pointer disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add project
                </button>
              </div>
              {content.projects.map((proj, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-[var(--pp-border)] bg-[var(--pp-surface-alt)] p-3 space-y-2"
                >
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      className="pp-input"
                      disabled={isBusy}
                      placeholder="Project Name"
                      value={proj.name}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          projects: prev.projects.map((p, i) =>
                            i === idx ? { ...p, name: e.target.value } : p
                          ),
                        }))
                      }
                    />
                    <input
                      className="pp-input"
                      disabled={isBusy}
                      placeholder="Tech stack (comma-separated)"
                      value={(proj.techStack ?? []).join(", ")}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          projects: prev.projects.map((p, i) =>
                            i === idx
                              ? {
                                  ...p,
                                  techStack: e.target.value
                                    .split(",")
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                }
                              : p
                          ),
                        }))
                      }
                    />
                  </div>
                  <input
                    className="pp-input"
                    disabled={isBusy}
                    placeholder="Project link (https://...)"
                    value={proj.link ?? ""}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        projects: prev.projects.map((p, i) =>
                          i === idx ? { ...p, link: e.target.value } : p
                        ),
                      }))
                    }
                  />
                  <textarea
                    rows={2}
                    disabled={isBusy}
                    className="pp-input resize-y"
                    placeholder="One bullet point per line"
                    value={(proj.highlights ?? []).join("\n")}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        projects: prev.projects.map((p, i) =>
                          i === idx
                            ? {
                                ...p,
                                highlights: e.target.value
                                  .split("\n")
                                  .map((line) => line.trim())
                                  .filter(Boolean),
                              }
                            : p
                        ),
                      }))
                    }
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      markDirty((prev) => ({
                        ...prev,
                        projects: prev.projects.filter((_, i) => i !== idx),
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--pp-danger-text)] hover:underline cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove project
                  </button>
                </div>
              ))}
            </section>

            <section className="pp-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--pp-ink)]">Education</h2>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    markDirty((prev) => ({
                      ...prev,
                      education: [
                        ...prev.education,
                        { institution: "", degree: "", field: "", period: "", details: "" },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--pp-primary)] hover:underline cursor-pointer disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add education
                </button>
              </div>
              {content.education.map((edu, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-[var(--pp-border)] bg-[var(--pp-surface-alt)] p-3 space-y-2"
                >
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      className="pp-input"
                      disabled={isBusy}
                      placeholder="Institution"
                      value={edu.institution}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          education: prev.education.map((item, i) =>
                            i === idx ? { ...item, institution: e.target.value } : item
                          ),
                        }))
                      }
                    />
                    <input
                      className="pp-input"
                      disabled={isBusy}
                      placeholder="Degree"
                      value={edu.degree}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          education: prev.education.map((item, i) =>
                            i === idx ? { ...item, degree: e.target.value } : item
                          ),
                        }))
                      }
                    />
                    <input
                      className="pp-input"
                      disabled={isBusy}
                      placeholder="Field of Study"
                      value={edu.field}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          education: prev.education.map((item, i) =>
                            i === idx ? { ...item, field: e.target.value } : item
                          ),
                        }))
                      }
                    />
                    <input
                      className="pp-input"
                      disabled={isBusy}
                      placeholder="Period"
                      value={edu.period}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          education: prev.education.map((item, i) =>
                            i === idx ? { ...item, period: e.target.value } : item
                          ),
                        }))
                      }
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      markDirty((prev) => ({
                        ...prev,
                        education: prev.education.filter((_, i) => i !== idx),
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--pp-danger-text)] hover:underline cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove education
                  </button>
                </div>
              ))}
            </section>

            <section className="pp-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--pp-ink)]">Certifications</h2>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    markDirty((prev) => ({
                      ...prev,
                      certifications: [...prev.certifications, { name: "", issuer: "", year: "" }],
                    }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--pp-primary)] hover:underline cursor-pointer disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add certification
                </button>
              </div>
              {content.certifications.map((cert, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-12 items-center">
                  <input
                    className="pp-input sm:col-span-5"
                    disabled={isBusy}
                    placeholder="Certification name"
                    value={cert.name}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        certifications: prev.certifications.map((c, i) =>
                          i === idx ? { ...c, name: e.target.value } : c
                        ),
                      }))
                    }
                  />
                  <input
                    className="pp-input sm:col-span-4"
                    disabled={isBusy}
                    placeholder="Issuer"
                    value={cert.issuer ?? ""}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        certifications: prev.certifications.map((c, i) =>
                          i === idx ? { ...c, issuer: e.target.value } : c
                        ),
                      }))
                    }
                  />
                  <input
                    className="pp-input sm:col-span-2"
                    disabled={isBusy}
                    placeholder="Year"
                    value={cert.year ?? ""}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        certifications: prev.certifications.map((c, i) =>
                          i === idx ? { ...c, year: e.target.value } : c
                        ),
                      }))
                    }
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    aria-label="Remove certification"
                    onClick={() =>
                      markDirty((prev) => ({
                        ...prev,
                        certifications: prev.certifications.filter((_, i) => i !== idx),
                      }))
                    }
                    className="text-[var(--pp-danger-text)] hover:bg-[var(--pp-danger-soft)] rounded-md p-1.5 justify-self-end cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </section>

            <section className="pp-card p-4 space-y-2">
              <h2 className="text-sm font-semibold text-[var(--pp-ink)]">Achievements</h2>
              <textarea
                rows={3}
                disabled={isBusy}
                aria-label="Achievements"
                placeholder="One achievement per line"
                value={(content.achievements ?? []).join("\n")}
                onChange={(e) =>
                  markDirty((prev) => ({
                    ...prev,
                    achievements: e.target.value
                      .split("\n")
                      .map((line) => line.trim())
                      .filter(Boolean),
                  }))
                }
                className="pp-input resize-y"
              />
            </section>
          </div>

          <aside className="xl:col-span-6 space-y-2.5">
            <div className="flex items-center justify-between text-xs px-1">
              <span className="font-medium text-[var(--pp-ink)] capitalize">
                A4 {template} Template Preview (Always White)
              </span>
              {dirty ? (
                <span className="text-[var(--pp-warn-text)]">
                  Unsaved edits — click Save to refresh preview
                </span>
              ) : (
                <span className="text-[var(--pp-success-text)]">Synced with PDF export</span>
              )}
            </div>
            {/* Resume preview always stays white regardless of app Light/Dark Mode */}
            <div className="overflow-hidden rounded-xl border border-[var(--pp-border)] bg-white shadow-sm aspect-[210/297]">
              <iframe
                key={`${selectedReportId}-${template}-${previewVersion}`}
                title="Tailored Resume Preview"
                sandbox=""
                src={getResumePreviewUrl(selectedReportId, template, previewVersion)}
                className="h-full w-full bg-white"
              />
            </div>
          </aside>
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingReportSwitch)}
        title="Discard unsaved changes?"
        description="You have unsaved edits in the current resume. Switching reports will discard them."
        confirmLabel="Discard edits"
        onCancel={() => setPendingReportSwitch(null)}
        onConfirm={() => {
          const target = pendingReportSwitch;
          setPendingReportSwitch(null);
          setDirty(false);
          setSelectedReportId(target);
          navigate(`/reports/${target}/resume`, { replace: true });
        }}
      />

      <ConfirmModal
        open={showRegenerateConfirm}
        title="Regenerate tailored resume?"
        description={
          dirty
            ? "You have unsaved edits. Regenerating will replace your current sections with a fresh AI draft (your local contact details will be preserved)."
            : "This will overwrite your current saved sections with a new AI-generated draft (your local contact details will be preserved)."
        }
        confirmLabel="Regenerate draft"
        loading={generating}
        onCancel={() => setShowRegenerateConfirm(false)}
        onConfirm={() => {
          setShowRegenerateConfirm(false);
          runGenerate(true);
        }}
      />
    </div>
  );
}
