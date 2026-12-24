import type { Metadata } from "next";
import React from "react";
import { UpdatesArchiveClient } from "../updates/UpdatesArchiveClient";

export const metadata: Metadata = {
  title: "Education Updates Archive | Pathway Education Consultancy",
  description: "Stay informed about important examinations, admissions and opportunities.",
};

export default function NewsArchiveRedirectPage() {
  return <UpdatesArchiveClient />;
}
