import { createFileRoute, redirect } from "@tanstack/react-router";

// Meloop itself is a standalone HTML/CSS/JS app in public/meloop/.
// The home route only forwards visitors to it.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ href: "/meloop/index.html" });
  },
});
