import React from "react";

interface CtaBandProps {
  heading?: string;
}

export function CtaBand({
  heading = "Your next chapter starts with a conversation",
}: CtaBandProps) {
  return (
    <section className="navy center">
      <h2>{heading}</h2>
      <p className="lead">Tell us where you are now and where you want to go.</p>
      <div className="actions">
        <a className="btn main" href="/#enquiry">
          Start your journey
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
    </section>
  );
}
