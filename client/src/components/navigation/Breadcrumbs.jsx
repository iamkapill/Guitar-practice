import React from "react";
import { ChevronRight } from "lucide-react";

export default function Breadcrumbs({ current }) {
  return (
    <div className="crumb" aria-label="Breadcrumb">
      <span>TOOLS</span>
      <ChevronRight size={13} aria-hidden="true" />
      <span>MUSIC</span>
      <ChevronRight size={13} aria-hidden="true" />
      <b>{current}</b>
    </div>
  );
}
