import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

// Meloop itself is a standalone HTML/CSS/JS app in public/meloop/.
// The home route only forwards visitors to it. The forward happens in the page
// itself (not on a server) so it also works on static hosts such as GitHub Pages,
// and BASE_URL keeps it correct when the site is served from a sub-path.
const playerUrl = `${import.meta.env.BASE_URL}meloop/index.html`;

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [{ httpEquiv: "refresh", content: `0; url=${playerUrl}` }],
  }),
  component: OpenPlayer,
});

function OpenPlayer() {
  useEffect(() => {
    window.location.replace(playerUrl);
  }, []);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "#08080c",
        color: "#b9b6c9",
        font: "15px/1.5 system-ui, sans-serif",
      }}
    >
      <a href={playerUrl} style={{ color: "inherit" }}>
        Opening Meloop…
      </a>
    </main>
  );
}
