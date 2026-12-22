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
      textClass: "text-[#568779]",
      strokeColor: "#568779",
      badgeClass: "border-[#C7DDD6] bg-[#EEF4F2] text-[#3F6B5F]",
    };
  }
  if (numeric >= 50) {
    return {
      label: "Moderate Fit",
      textClass: "text-[#9A6B2F]",
      strokeColor: "#B7833B",
      badgeClass: "border-[#EAD9BC] bg-[#FBF6EC] text-[#8A5D24]",
    };
  }
  return {
    label: "Needs Preparation",
    textClass: "text-[#A04747]",
    strokeColor: "#B85C5C",
    badgeClass: "border-[#E9CACA] bg-[#FDF3F3] text-[#8E3C3C]",
  };
}

export function getSeverityMeta(severity) {
  switch (severity) {
    case "high":
      return {
        label: "High",
        badgeClass: "border-[#E9CACA] bg-[#FDF3F3] text-[#8E3C3C]",
      };
    case "medium":
      return {
        label: "Medium",
        badgeClass: "border-[#EAD9BC] bg-[#FBF6EC] text-[#8A5D24]",
      };
    default:
      return {
        label: "Low",
        badgeClass: "border-[#CBDCEB] bg-[#E9F0F7] text-[#365D89]",
      };
  }
}

export function getDifficultyMeta(difficulty) {
  switch (difficulty) {
    case "hard":
      return "border-[#E9CACA] bg-[#FDF3F3] text-[#8E3C3C]";
    case "easy":
      return "border-[#C7DDD6] bg-[#EEF4F2] text-[#3F6B5F]";
    default:
      return "border-[#CBDCEB] bg-[#E9F0F7] text-[#365D89]";
  }
}
