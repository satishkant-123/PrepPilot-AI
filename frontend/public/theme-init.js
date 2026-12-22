try {
  if (localStorage.getItem("preppilot_theme") === "dark") {
    document.documentElement.classList.add("dark");
  }
} catch (_err) {
  // Ignore storage errors (private browsing)
}
