"use strict";
(() => {
  // Existing site beacon only. Do not report review/loopback sessions.
  if (location.hostname === "jovey.co" && !document.querySelector('meta[name="robots"][content*="noindex"]')) {
    const beacon = document.createElement("script");
    beacon.src = "/analytics.js";
    document.head.append(beacon);
  }
  const finder = document.querySelector("#finder");
  if (finder) {
    const cards = Array.from(document.querySelectorAll("[data-search]"));
    const fold = value => value.normalize("NFC").toLowerCase();
    const field = finder.querySelector("input");
    const filters = Array.from(finder.querySelectorAll("[data-language]"));
    const status = document.querySelector('[role="status"]');
    let selected = finder.querySelector("[aria-pressed=true]")?.dataset.language || "";
    function filter() {
      const terms = fold(field.value.trim()).split(/\s+/);
      cards.forEach(card => {
        const editions = Array.from(card.querySelectorAll(".edition"));
        const current = selected ? editions.find(edition => edition.lang === selected) : editions[0];
        editions.forEach(edition => { edition.hidden = edition !== current; });
        card.hidden = !current || !terms.every(t => fold(card.dataset.search).includes(t));
      });
      status.hidden = cards.some(card => !card.hidden);
    }
    filters.forEach(btn => btn.addEventListener("click", () => {
      selected = btn.dataset.language;
      filters.forEach(other => {
        other.classList.toggle("active", other === btn);
        other.setAttribute("aria-pressed", String(other === btn));
      });
      filter();
    }));
    field.addEventListener("input", filter);
    finder.hidden = false;
    filter();
  }
  // Ephemeral DOM events only. No collector, cookie or persistent identifier.
  function signal(name, element, placement, destination) {
    const episode = element.closest("[data-episode]").dataset.episode;
    const locale = element.closest("[lang]").lang;
    document.dispatchEvent(new CustomEvent("farm:" + name, {detail: {episode, locale, placement, destination}}));
  }
  document.querySelectorAll("a[data-placement]").forEach(a => {
    a.addEventListener("click", () => signal("watch", a, a.dataset.placement, a.href));
  });
  const load = document.querySelector("button[data-video]");
  if (!load) return;
  load.hidden = false;
  load.addEventListener("click", () => {
    const frame = document.createElement("iframe");
    const destination = "https://www.youtube-nocookie.com/embed/" + load.dataset.video;
    frame.src = destination + "?enablejsapi=1&origin=" + encodeURIComponent(location.origin);
    frame.title = document.querySelector("h1").textContent;
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    const screen = load.parentElement;
    screen.replaceChildren(frame);
    frame.focus();
    // Only a genuine player state transition counts. A click to load is not playback.
    window.onYouTubeIframeAPIReady = () => {
      let started = false;
      new window.YT.Player(frame, {events: {onStateChange(e) {
        if (!started && e.data === window.YT.PlayerState.PLAYING) {
          started = true;
          signal("play", frame, "embed", destination);
        }
      }}});
    };
    const api = document.createElement("script");
    api.src = "https://www.youtube.com/iframe_api";
    document.head.append(api);
  }, {once:true});
})();
