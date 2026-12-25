import React from "react";
import { EditorialKicker } from "@/components/ui/EditorialPrimitives";

interface CtaBandProps {
  heading?: string;
  bandClass?: string;
}

export function CtaBand({
  heading = "Your next chapter starts with a conversation",
  bandClass = "band-white",
}: CtaBandProps) {
  return (
    <section className={`${bandClass} cta-closing center`}>
      <div className="cta-closing-inner" data-reveal="">
        <EditorialKicker>Speak With Our Team</EditorialKicker>
        <h2>{heading}</h2>
        <p className="lead">
          Tell us where you are now and where you want to go — speak one-to-one with a Pathway
          counsellor.
        </p>
        <div className="actions">
          <a className="btn main" href="/#enquiry">
            Talk to a counsellor
          </a>
          <a
            className="btn"
            href="https://wa.me/919409161562"
            target="_blank"
            rel="noopener noreferrer"
          >
            Message on WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
