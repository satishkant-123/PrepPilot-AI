export function formatDate(isoString) {
  if (!isoString) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(isoString));
  } catch {
    return "";
  }
}

export function getScoreMeta(score) {
  const numeric = Number(score ?? 0);
  if (numeric >= 75) {
    return {
      label: "Strong Fit",
      textClass: "text-[var(--pp-success-text)]",
      strokeColor: "var(--pp-success)",
      badgeClass: "pp-badge-success",
    };
  }
  if (numeric >= 50) {
    return {
      label: "Moderate Fit",
      textClass: "text-[var(--pp-warn-text)]",
      strokeColor: "var(--pp-warn)",
      badgeClass: "pp-badge-warn",
    };
  }
  return {
    label: "Needs Preparation",
    textClass: "text-[var(--pp-danger-text)]",
    strokeColor: "var(--pp-danger)",
    badgeClass: "pp-badge-danger",
  };
}

export function getSeverityMeta(severity) {
  switch (severity) {
    case "high":
      return { label: "High", badgeClass: "pp-badge-danger" };
    case "medium":
      return { label: "Medium", badgeClass: "pp-badge-warn" };
    default:
      return { label: "Low", badgeClass: "pp-badge-info" };
  }
}

export function getDifficultyMeta(difficulty) {
  switch (difficulty) {
    case "hard":
      return "pp-badge-danger";
    case "easy":
      return "pp-badge-success";
    default:
      return "pp-badge-info";
  }
}
