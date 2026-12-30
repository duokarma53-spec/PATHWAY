"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  User,
  Phone,
  Mail,
  MessageSquare,
  MapPin,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ArrowRight,
  ExternalLink,
  FlaskConical,
  Briefcase,
  BookOpen,
  Check,
  Globe,
  Building2,
  Search,
  Sparkles,
  X,
  CheckCircle2,
  Loader2,
  RotateCcw,
} from "lucide-react";
import {
  CONSENT_TEXT_ENQUIRY,
  GUARDIAN_CONSENT_TEXT,
  MARKETING_CONSENT_TEXT,
  POLICY_VERSION,
} from "@/lib/policy-content";
import {
  COURSES_BY_STREAM,
  DOMESTIC_LOCATIONS,
  INTERNATIONAL_COUNTRIES,
  STREAMS,
  type InstitutionItem,
  type StreamId,
  type StudyPreference,
} from "@/lib/counselling-wizard-data";
import { PrivacyPolicyReaderModal } from "@/components/ui/PrivacyPolicyReaderModal";
import { EditorialKicker } from "@/components/ui/EditorialPrimitives";

interface MatchedInstitution extends InstitutionItem {
  matchingCourses: string[];
}

interface WizardState {
  stream: StreamId | "";
  course: string;
  courseOther: string;
  studyPreference: StudyPreference | "";
  preferredLocation: string;
  selectedInstitutions: string[];
  openToSuggestions: boolean;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  message: string;
  isUnder18: boolean;
  guardianName: string;
  guardianRelationship: "Parent" | "Legal Guardian" | "Other";
  guardianConsent: boolean;
  privacyConsent: boolean;
  marketingConsent: boolean;
  website: string; // honeypot
}

const INITIAL_WIZARD_STATE: WizardState = {
  stream: "",
  course: "",
  courseOther: "",
  studyPreference: "",
  preferredLocation: "",
  selectedInstitutions: [],
  openToSuggestions: false,
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  message: "",
  isUnder18: false,
  guardianName: "",
  guardianRelationship: "Parent",
  guardianConsent: false,
  privacyConsent: false,
  marketingConsent: false,
  website: "",
};

const STEP_META = [
  { num: 1, label: "Stream" },
  { num: 2, label: "Course" },
  { num: 3, label: "Destination" },
  { num: 4, label: "Universities" },
  { num: 5, label: "Details" },
  { num: 6, label: "Consent" },
] as const;

const TOTAL_STEPS = STEP_META.length;

function createIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `enq-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function StreamIcon({ stream }: { stream: StreamId }) {
  if (stream === "Science") return <FlaskConical size={20} strokeWidth={1.7} aria-hidden="true" />;
  if (stream === "Commerce") return <Briefcase size={20} strokeWidth={1.7} aria-hidden="true" />;
  return <BookOpen size={20} strokeWidth={1.7} aria-hidden="true" />;
}

function WhatsAppSolidIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2a9.9 9.9 0 0 0-8.49 15l-1.08 3.96 4.06-1.06A9.92 9.92 0 0 0 12.04 22c5.48 0 9.94-4.46 9.94-9.95A9.94 9.94 0 0 0 12.04 2zm5.79 14.12c-.24.68-1.42 1.3-1.97 1.37-.51.07-1.15.1-1.85-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.25.6.85 2.07.92 2.22.07.15.12.33.02.52-.1.2-.15.32-.3.49-.15.18-.31.39-.44.52-.15.15-.3.31-.13.61.17.3.77 1.27 1.66 2.06 1.14 1.02 2.11 1.34 2.41 1.49.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.34.07.12.07.72-.17 1.4z" />
    </svg>
  );
}

export function EnquirySection() {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<WizardState>(INITIAL_WIZARD_STATE);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedSummary, setSubmittedSummary] = useState<{
    fullName: string;
    stream: string;
    course: string;
    studyPreference: string;
    preferredLocation: string;
    institutions: string[];
    openToSuggestions: boolean;
    message: string;
  } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [policyAcknowledged, setPolicyAcknowledged] = useState(false);
  const [challengeToken, setChallengeToken] = useState("");
  const [turnstileSiteKey, setTurnstileSiteKey] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState("");

  // Step 4 Institution state
  const [instSearch, setInstSearch] = useState("");
  const [institutions, setInstitutions] = useState<MatchedInstitution[]>([]);
  const [loadingInstitutions, setLoadingInstitutions] = useState(false);
  const [instFetchedKey, setInstFetchedKey] = useState("");
  const [liveLocations, setLiveLocations] = useState<string[]>([]);

  const readPolicyBtnRef = useRef<HTMLButtonElement>(null);
  const formPanelRef = useRef<HTMLFormElement>(null);

  const refreshSecurityChallenge = useCallback(async () => {
    setIdempotencyKey(createIdempotencyKey());
    try {
      const res = await fetch("/api/enquiry/challenge", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { token?: string; turnstileSiteKey?: string | null };
        if (data.token) setChallengeToken(data.token);
        if (data.turnstileSiteKey) setTurnstileSiteKey(data.turnstileSiteKey);
      }
    } catch {
      // Handled smoothly on submit
    }
  }, []);

  useEffect(() => {
    let active = true;
    const initChallenge = async () => {
      try {
        const res = await fetch("/api/enquiry/challenge", { cache: "no-store" });
        if (res.ok && active) {
          const data = (await res.json()) as { token?: string; turnstileSiteKey?: string | null };
          setIdempotencyKey(createIdempotencyKey());
          if (data.token) setChallengeToken(data.token);
          if (data.turnstileSiteKey) setTurnstileSiteKey(data.turnstileSiteKey);
        }
      } catch {
        // Handled smoothly on submit
      }
    };
    initChallenge();
    return () => {
      active = false;
    };
  }, []);

  // Fetch verified institutions from Supabase when entering Step 3 or Step 4
  useEffect(() => {
    if (!formData.studyPreference) return;
    if (step !== 3 && step !== 4) return;

    const queryKey = `${formData.stream}|${formData.course}|${formData.studyPreference}|${formData.preferredLocation}`;
    if (step === 4 && queryKey === instFetchedKey) return;

    const controller = new AbortController();
    const fetchInstitutions = async () => {
      setLoadingInstitutions(true);
      try {
        const params = new URLSearchParams({
          stream: formData.stream,
          course: formData.course,
          preference: formData.studyPreference,
          location: formData.preferredLocation,
        });
        const res = await fetch(`/api/institutions?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as {
            institutions?: MatchedInstitution[];
            availableLocations?: string[];
          };
          setInstitutions(Array.isArray(data.institutions) ? data.institutions : []);
          if (Array.isArray(data.availableLocations)) {
            setLiveLocations(data.availableLocations);
          }
          setInstFetchedKey(queryKey);
        }
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          setInstitutions([]);
        }
      } finally {
        setLoadingInstitutions(false);
      }
    };

    fetchInstitutions();
    return () => controller.abort();
  }, [
    step,
    formData.stream,
    formData.course,
    formData.studyPreference,
    formData.preferredLocation,
    instFetchedKey,
  ]);

  const clearError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const courseOptions = useMemo(() => {
    if (!formData.stream) return [];
    return COURSES_BY_STREAM[formData.stream] || [];
  }, [formData.stream]);

  const locationOptions = useMemo(() => {
    if (formData.studyPreference === "Domestic") {
      const merged = Array.from(
        new Set([...liveLocations.filter(Boolean), ...DOMESTIC_LOCATIONS])
      );
      return merged;
    }
    if (formData.studyPreference === "International") {
      const merged = Array.from(
        new Set([...liveLocations.filter(Boolean), ...INTERNATIONAL_COUNTRIES])
      );
      return merged;
    }
    return [];
  }, [formData.studyPreference, liveLocations]);

  const filteredInstitutions = useMemo(() => {
    const q = instSearch.trim().toLowerCase();
    if (!q) return institutions;
    return institutions.filter(
      (inst) =>
        inst.name.toLowerCase().includes(q) ||
        inst.city.toLowerCase().includes(q) ||
        inst.country.toLowerCase().includes(q) ||
        inst.popularCourses.some((c) => c.toLowerCase().includes(q))
    );
  }, [institutions, instSearch]);

  const effectiveCourse =
    formData.course === "Other"
      ? formData.courseOther.trim() || "Other"
      : formData.course;

  const toggleInstitution = (name: string) => {
    setFormData((prev) => {
      const exists = prev.selectedInstitutions.includes(name);
      const nextSelected = exists
        ? prev.selectedInstitutions.filter((n) => n !== name)
        : prev.selectedInstitutions.length < 10
          ? [...prev.selectedInstitutions, name]
          : prev.selectedInstitutions;
      return {
        ...prev,
        selectedInstitutions: nextSelected,
        openToSuggestions: exists ? prev.openToSuggestions : false,
      };
    });
    clearError("institutions");
  };

  const validateStep = (currentStep: number): boolean => {
    const errs: Record<string, string> = {};

    if (currentStep === 1) {
      if (!formData.stream) {
        errs.stream = "Please select a stream to continue.";
      }
    }

    if (currentStep === 2) {
      if (!formData.course) {
        errs.course = "Please select a course to continue.";
      } else if (formData.course === "Other" && formData.courseOther.trim().length < 2) {
        errs.courseOther = "Tell us which course you are interested in.";
      }
    }

    if (currentStep === 3) {
      if (!formData.studyPreference) {
        errs.studyPreference = "Please choose Domestic or International study.";
      }
    }

    if (currentStep === 4) {
      // Optional step: allow continuing if at least one institution OR open to suggestions OR no matches exist
      if (
        formData.selectedInstitutions.length === 0 &&
        !formData.openToSuggestions &&
        filteredInstitutions.length > 0
      ) {
        // Gentle requirement: let them either pick an institution or explicitly mark "Open to suggestions"
        errs.institutions =
          "Select at least one institution or choose “I am open to suggestions” to continue.";
      }
    }

    if (currentStep === 5) {
      if (formData.firstName.trim().length < 1) {
        errs.firstName = "Please enter your first name.";
      }
      if (formData.lastName.trim().length < 1) {
        errs.lastName = "Please enter your last name.";
      }
      const digits = formData.phone.replace(/\D/g, "");
      if (digits.length < 7 || digits.length > 15) {
        errs.phone = "Please enter a valid contact number.";
      }
      if (
        formData.email.trim() &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())
      ) {
        errs.email = "Please enter a valid email address.";
      }
    }

    if (currentStep === 6) {
      if (formData.isUnder18) {
        if (formData.guardianName.trim().length < 2) {
          errs.guardianName = "Parent or legal guardian full name is required.";
        }
        if (!formData.guardianRelationship) {
          errs.guardianRelationship = "Please select the guardian relationship.";
        }
        if (!formData.guardianConsent) {
          errs.guardianConsent = "Verifiable parent or guardian consent is required.";
        }
      }
      if (!formData.privacyConsent) {
        errs.privacyConsent = "Please read and agree to the Privacy Policy before submitting.";
      }
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const scrollToFormTop = () => {
    if (formPanelRef.current) {
      const rect = formPanelRef.current.getBoundingClientRect();
      if (rect.top < 0 || rect.top > window.innerHeight * 0.5) {
        formPanelRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  const goNext = () => {
    if (!validateStep(step)) return;
    setSubmitError(null);
    // If on step 4 with no matching institutions, automatically record open-to-suggestions so counsellors know
    if (step === 4 && formData.selectedInstitutions.length === 0 && !formData.openToSuggestions) {
      setFormData((prev) => ({ ...prev, openToSuggestions: true }));
    }
    setStep((s) => Math.min(TOTAL_STEPS, s + 1));
    requestAnimationFrame(scrollToFormTop);
  };

  const goBack = () => {
    setSubmitError(null);
    setFieldErrors({});
    setStep((s) => Math.max(1, s - 1));
    requestAnimationFrame(scrollToFormTop);
  };

  const jumpToStep = (targetStep: number) => {
    if (targetStep < step) {
      setSubmitError(null);
      setFieldErrors({});
      setStep(targetStep);
      requestAnimationFrame(scrollToFormTop);
    }
  };

  const handleAcknowledgePolicy = () => {
    setPolicyAcknowledged(true);
    setPolicyModalOpen(false);
    requestAnimationFrame(() => readPolicyBtnRef.current?.focus());
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (step < TOTAL_STEPS) {
      goNext();
      return;
    }

    if (submitting) return;
    if (!validateStep(6)) return;

    setSubmitting(true);
    setSubmitError(null);

    try {
      const formEl = e.currentTarget;
      const turnstileEl = formEl.querySelector<HTMLInputElement>(
        'input[name="cf-turnstile-response"]'
      );

      const fullName = `${formData.firstName.trim()} ${formData.lastName.trim()}`.trim();

      const res = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          fullName,
          phone: formData.phone.trim(),
          email: formData.email.trim(),
          stream: formData.stream,
          course: formData.course,
          courseOther: formData.course === "Other" ? formData.courseOther.trim() : "",
          studyPreference: formData.studyPreference,
          preferredLocation: formData.preferredLocation,
          selectedInstitutions: formData.selectedInstitutions,
          openToSuggestions:
            formData.openToSuggestions || formData.selectedInstitutions.length === 0,
          message: formData.message.trim(),
          privacyConsent: formData.privacyConsent,
          marketingConsent: formData.marketingConsent,
          policyVersion: POLICY_VERSION,
          policyAcknowledged,
          isUnder18: formData.isUnder18,
          guardianName: formData.isUnder18 ? formData.guardianName.trim() : undefined,
          guardianRelationship: formData.isUnder18 ? formData.guardianRelationship : undefined,
          guardianConsent: formData.isUnder18 ? formData.guardianConsent : false,
          challengeToken,
          turnstileToken: turnstileEl?.value || undefined,
          idempotencyKey,
          website: formData.website,
        }),
      });

      const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !data.ok) {
        setSubmitError(
          data.error || "Please wait a few minutes and re-submit the form."
        );
        await refreshSecurityChallenge();
        return;
      }

      setSubmittedSummary({
        fullName,
        stream: formData.stream,
        course: effectiveCourse,
        studyPreference:
          formData.studyPreference === "Domestic"
            ? "Domestic — Study in India"
            : "International — Study Abroad",
        preferredLocation: formData.preferredLocation,
        institutions: formData.selectedInstitutions,
        openToSuggestions:
          formData.openToSuggestions || formData.selectedInstitutions.length === 0,
        message:
          data.message ||
          "Your enquiry has been received. A counsellor will contact you.",
      });
      setFieldErrors({});
      setPolicyAcknowledged(false);
      await refreshSecurityChallenge();
    } catch {
      setSubmitError(
        "Network error while sending. Please call +91 75062 84722 or WhatsApp +91 94091 61562."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormData(INITIAL_WIZARD_STATE);
    setSubmittedSummary(null);
    setSubmitError(null);
    setFieldErrors({});
    setInstSearch("");
    setInstFetchedKey("");
    setStep(1);
    refreshSecurityChallenge();
  };

  const progressPct = ((step - 1) / (TOTAL_STEPS - 1)) * 100;

  return (
    <section id="enquiry" className="enquiry-showcase">
      <div className="enquiry-bg" aria-hidden="true" />
      <div className="enquiry-wash" aria-hidden="true" />

      <div className="enquiry-container">
        {/* Left Column — Editorial Heading & Direct Counselling Contacts */}
        <div className="enquiry-left">
          <EditorialKicker tone="dark">DIRECT COUNSELLING</EditorialKicker>
          <h2 className="enquiry-heading">
            Your next chapter
            <br />
            starts <em className="enquiry-heading-italic">here.</em>
          </h2>
          <p className="enquiry-intro">
            Tell us your stream, course interest, and where you would like to study. Our
            counselling team will prepare personalised guidance before we connect with you.
          </p>

          <div className="enquiry-cards">
            <a className="enquiry-contact-card" href="tel:+917506284722">
              <span className="enq-card-icon outline" aria-hidden="true">
                <User size={19} strokeWidth={1.7} />
              </span>
              <span className="enq-card-body">
                <strong>Ateka Chunawala</strong>
                <small>
                  <Phone size={13} strokeWidth={1.8} aria-hidden="true" />
                  +91 75062 84722
                </small>
              </span>
              <ChevronRight size={18} className="enq-card-chevron" aria-hidden="true" />
            </a>

            <a
              className="enquiry-contact-card"
              href="https://wa.me/919409161562"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="enq-card-icon whatsapp" aria-hidden="true">
                <WhatsAppSolidIcon />
              </span>
              <span className="enq-card-body">
                <strong>Faizah Kutervadli (WhatsApp)</strong>
                <small>
                  <Phone size={13} strokeWidth={1.8} aria-hidden="true" />
                  +91 94091 61562
                </small>
              </span>
              <ChevronRight size={18} className="enq-card-chevron" aria-hidden="true" />
            </a>
          </div>

          <div className="enquiry-office">
            <MapPin size={20} strokeWidth={1.8} className="enq-office-pin" aria-hidden="true" />
            <div>
              <strong>Our Office</strong>
              <p>1st Floor, Yusuf Corner, Godi Road, Dahod 389151, Gujarat.</p>
            </div>
          </div>
        </div>

        {/* Right Column — Multi-Step Student Counselling Application Wizard */}
        <form
          ref={formPanelRef}
          noValidate
          id="enquiry-form"
          className="enquiry-glass-form wiz-form"
          onSubmit={handleSubmit}
        >
          <div className="enq-panel-accent" aria-hidden="true" />

          {/* Honeypot */}
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              left: "-9999px",
              width: 1,
              height: 1,
              overflow: "hidden",
            }}
          >
            <label htmlFor="enq-website">Website</label>
            <input
              id="enq-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={formData.website}
              onChange={(e) => setFormData({ ...formData, website: e.target.value })}
            />
          </div>

          {submittedSummary ? (
            <div className="wiz-success-state" role="status">
              <div className="wiz-success-icon" aria-hidden="true">
                <CheckCircle2 size={30} strokeWidth={1.7} />
              </div>
              <h3 className="enq-form-title">Application received</h3>
              <p className="wiz-success-text">{submittedSummary.message}</p>

              <div className="wiz-summary-card">
                <div className="wiz-summary-row">
                  <span>Applicant</span>
                  <strong>{submittedSummary.fullName}</strong>
                </div>
                <div className="wiz-summary-row">
                  <span>Stream</span>
                  <strong>{submittedSummary.stream}</strong>
                </div>
                <div className="wiz-summary-row">
                  <span>Course</span>
                  <strong>{submittedSummary.course}</strong>
                </div>
                <div className="wiz-summary-row">
                  <span>Study Preference</span>
                  <strong>
                    {submittedSummary.studyPreference}
                    {submittedSummary.preferredLocation
                      ? ` · ${submittedSummary.preferredLocation}`
                      : ""}
                  </strong>
                </div>
                <div className="wiz-summary-row">
                  <span>Institutions</span>
                  <strong>
                    {submittedSummary.institutions.length > 0
                      ? submittedSummary.institutions.join(", ")
                      : "Open to counsellor suggestions"}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                className="wiz-btn-secondary"
                onClick={handleReset}
              >
                <RotateCcw size={15} strokeWidth={1.8} aria-hidden="true" />
                <span>Start another enquiry</span>
              </button>
            </div>
          ) : (
            <>
              {/* Wizard Progress Header */}
              <div className="wiz-header">
                <div className="wiz-header-top">
                  <span className="wiz-step-counter">
                    Step {step} of {TOTAL_STEPS}
                  </span>
                  <span className="wiz-step-name">{STEP_META[step - 1].label}</span>
                </div>

                <div className="wiz-progress-track" aria-hidden="true">
                  <div
                    className="wiz-progress-fill"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                <ol className="wiz-steps-list" aria-label="Application progress">
                  {STEP_META.map((item) => {
                    const isCompleted = item.num < step;
                    const isCurrent = item.num === step;
                    return (
                      <li key={item.num} className="wiz-step-item">
                        <button
                          type="button"
                          disabled={!isCompleted}
                          onClick={() => jumpToStep(item.num)}
                          className={`wiz-step-dot ${
                            isCurrent
                              ? "is-current"
                              : isCompleted
                                ? "is-completed"
                                : ""
                          }`}
                          aria-current={isCurrent ? "step" : undefined}
                        >
                          <span className="wiz-dot-circle">
                            {isCompleted ? (
                              <Check size={11} strokeWidth={2.5} aria-hidden="true" />
                            ) : (
                              item.num
                            )}
                          </span>
                          <span className="wiz-dot-label">{item.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* Dynamic Step Body */}
              <div key={step} className="wiz-step-panel">
                {/* ── STEP 1: STREAM ── */}
                {step === 1 && (
                  <div>
                    <h3 className="enq-form-title">Which stream are you interested in?</h3>
                    <p className="enq-form-subtitle">
                      Choose one stream so we can tailor relevant courses for you.
                    </p>

                    <div className="wiz-stream-grid" role="radiogroup" aria-label="Select stream">
                      {STREAMS.map((streamOpt) => {
                        const selected = formData.stream === streamOpt.id;
                        return (
                          <button
                            key={streamOpt.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={`wiz-select-card wiz-stream-card ${selected ? "is-selected" : ""}`}
                            onClick={() => {
                              setFormData((prev) => {
                                const validCourseIds = new Set(
                                  COURSES_BY_STREAM[streamOpt.id].map((c) => c.id)
                                );
                                const keepCourse = validCourseIds.has(prev.course);
                                return {
                                  ...prev,
                                  stream: streamOpt.id,
                                  course: keepCourse ? prev.course : "",
                                  courseOther:
                                    keepCourse && prev.course === "Other"
                                      ? prev.courseOther
                                      : "",
                                  selectedInstitutions: keepCourse
                                    ? prev.selectedInstitutions
                                    : [],
                                };
                              });
                              clearError("stream");
                            }}
                          >
                            <span className="wiz-card-icon" aria-hidden="true">
                              <StreamIcon stream={streamOpt.id} />
                            </span>
                            <span className="wiz-card-content">
                              <strong className="wiz-card-title">{streamOpt.label}</strong>
                              <span className="wiz-card-desc">{streamOpt.tagline}</span>
                              <small className="wiz-card-meta">{streamOpt.examples}</small>
                            </span>
                            <span className="wiz-card-check" aria-hidden="true">
                              {selected && <Check size={14} strokeWidth={2.5} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {fieldErrors.stream && (
                      <span className="enq-error-msg" role="alert">
                        {fieldErrors.stream}
                      </span>
                    )}
                  </div>
                )}

                {/* ── STEP 2: COURSE ── */}
                {step === 2 && (
                  <div>
                    <div className="wiz-context-pill">
                      <span>{formData.stream} Stream</span>
                    </div>
                    <h3 className="enq-form-title">Which course interests you?</h3>
                    <p className="enq-form-subtitle">
                      Select the course you want to explore. Pick &ldquo;Other&rdquo; if yours isn&apos;t listed.
                    </p>

                    <div className="wiz-course-grid" role="radiogroup" aria-label="Select course">
                      {courseOptions.map((c) => {
                        const selected = formData.course === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={`wiz-course-chip ${selected ? "is-selected" : ""}`}
                            onClick={() => {
                              setFormData((prev) => ({
                                ...prev,
                                course: c.id,
                                courseOther: c.id === "Other" ? prev.courseOther : "",
                                selectedInstitutions:
                                  prev.course === c.id ? prev.selectedInstitutions : [],
                              }));
                              clearError("course");
                              clearError("courseOther");
                            }}
                          >
                            <span>{c.label}</span>
                            {selected && (
                              <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {formData.course === "Other" && (
                      <div className="enq-field wiz-other-field">
                        <label htmlFor="wiz-course-other">
                          Tell us which course you are interested in. *
                        </label>
                        <div
                          className={`enq-input-wrap ${
                            fieldErrors.courseOther ? "is-invalid" : ""
                          }`}
                        >
                          <BookOpen
                            size={16}
                            strokeWidth={1.7}
                            className="enq-field-icon"
                            aria-hidden="true"
                          />
                          <input
                            id="wiz-course-other"
                            type="text"
                            maxLength={120}
                            placeholder="e.g. Forensic Science, Aviation, Digital Marketing..."
                            value={formData.courseOther}
                            onChange={(e) => {
                              setFormData((prev) => ({
                                ...prev,
                                courseOther: e.target.value,
                              }));
                              clearError("courseOther");
                            }}
                          />
                        </div>
                        {fieldErrors.courseOther && (
                          <span className="enq-error-msg" role="alert">
                            {fieldErrors.courseOther}
                          </span>
                        )}
                      </div>
                    )}

                    {fieldErrors.course && (
                      <span className="enq-error-msg" role="alert">
                        {fieldErrors.course}
                      </span>
                    )}
                  </div>
                )}

                {/* ── STEP 3: STUDY DESTINATION ── */}
                {step === 3 && (
                  <div>
                    <div className="wiz-context-pill">
                      <span>
                        {formData.stream} · {effectiveCourse}
                      </span>
                    </div>
                    <h3 className="enq-form-title">Where would you like to study?</h3>
                    <p className="enq-form-subtitle">
                      Choose between studying in India or exploring international destinations.
                    </p>

                    <div
                      className="wiz-dest-grid"
                      role="radiogroup"
                      aria-label="Study destination preference"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={formData.studyPreference === "Domestic"}
                        className={`wiz-select-card wiz-dest-card ${
                          formData.studyPreference === "Domestic" ? "is-selected" : ""
                        }`}
                        onClick={() => {
                          setFormData((prev) => ({
                            ...prev,
                            studyPreference: "Domestic",
                            preferredLocation:
                              prev.studyPreference === "Domestic"
                                ? prev.preferredLocation
                                : "",
                            selectedInstitutions:
                              prev.studyPreference === "Domestic"
                                ? prev.selectedInstitutions
                                : [],
                          }));
                          setInstFetchedKey("");
                          clearError("studyPreference");
                        }}
                      >
                        <span className="wiz-card-icon" aria-hidden="true">
                          <Building2 size={20} strokeWidth={1.7} />
                        </span>
                        <span className="wiz-card-content">
                          <strong className="wiz-card-title">Domestic</strong>
                          <span className="wiz-card-desc">Study in India</span>
                        </span>
                        <span className="wiz-card-check" aria-hidden="true">
                          {formData.studyPreference === "Domestic" && (
                            <Check size={14} strokeWidth={2.5} />
                          )}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="radio"
                        aria-checked={formData.studyPreference === "International"}
                        className={`wiz-select-card wiz-dest-card ${
                          formData.studyPreference === "International" ? "is-selected" : ""
                        }`}
                        onClick={() => {
                          setFormData((prev) => ({
                            ...prev,
                            studyPreference: "International",
                            preferredLocation:
                              prev.studyPreference === "International"
                                ? prev.preferredLocation
                                : "",
                            selectedInstitutions:
                              prev.studyPreference === "International"
                                ? prev.selectedInstitutions
                                : [],
                          }));
                          setInstFetchedKey("");
                          clearError("studyPreference");
                        }}
                      >
                        <span className="wiz-card-icon" aria-hidden="true">
                          <Globe size={20} strokeWidth={1.7} />
                        </span>
                        <span className="wiz-card-content">
                          <strong className="wiz-card-title">International</strong>
                          <span className="wiz-card-desc">Study Abroad</span>
                        </span>
                        <span className="wiz-card-check" aria-hidden="true">
                          {formData.studyPreference === "International" && (
                            <Check size={14} strokeWidth={2.5} />
                          )}
                        </span>
                      </button>
                    </div>

                    {fieldErrors.studyPreference && (
                      <span className="enq-error-msg" role="alert">
                        {fieldErrors.studyPreference}
                      </span>
                    )}

                    {formData.studyPreference && (
                      <div className="wiz-location-box">
                        <label className="wiz-location-label">
                          {formData.studyPreference === "Domestic"
                            ? "Preferred Indian state / region (optional)"
                            : "Preferred country (optional)"}
                        </label>
                        <div className="wiz-location-chips">
                          {locationOptions.map((loc) => {
                            const active = formData.preferredLocation === loc;
                            return (
                              <button
                                key={loc}
                                type="button"
                                className={`wiz-loc-chip ${active ? "is-selected" : ""}`}
                                onClick={() => {
                                  setFormData((prev) => ({
                                    ...prev,
                                    preferredLocation: active ? "" : loc,
                                  }));
                                  setInstFetchedKey("");
                                }}
                              >
                                {loc}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ── STEP 4: UNIVERSITIES & COLLEGES ── */}
                {step === 4 && (
                  <div>
                    <div className="wiz-context-pill">
                      <span>
                        {formData.stream} · {effectiveCourse} ·{" "}
                        {formData.studyPreference === "Domestic"
                          ? "India"
                          : "Study Abroad"}
                        {formData.preferredLocation
                          ? ` · ${formData.preferredLocation}`
                          : ""}
                      </span>
                    </div>
                    <h3 className="enq-form-title">Select universities &amp; colleges</h3>
                    <p className="enq-form-subtitle">
                      Shortlist institutions from our verified directory, or let our counsellors suggest the best fit.
                    </p>

                    {/* Search Field */}
                    <div className="enq-input-wrap wiz-search-wrap">
                      <Search
                        size={16}
                        strokeWidth={1.8}
                        className="enq-field-icon"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        aria-label="Search institutions by name"
                        placeholder="Search institutions by name, city, or course..."
                        value={instSearch}
                        onChange={(e) => setInstSearch(e.target.value)}
                      />
                    </div>

                    {/* Selected Institutions Chips */}
                    {formData.selectedInstitutions.length > 0 && (
                      <div className="wiz-selected-area" aria-label="Selected institutions">
                        <span className="wiz-selected-label">
                          Selected ({formData.selectedInstitutions.length})
                        </span>
                        <div className="wiz-selected-chips">
                          {formData.selectedInstitutions.map((name) => (
                            <span key={name} className="wiz-selected-chip">
                              <span>{name}</span>
                              <button
                                type="button"
                                aria-label={`Remove ${name}`}
                                onClick={() => toggleInstitution(name)}
                              >
                                <X size={13} strokeWidth={2.2} aria-hidden="true" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Open to Suggestions Option */}
                    <button
                      type="button"
                      className={`wiz-open-option ${
                        formData.openToSuggestions ? "is-selected" : ""
                      }`}
                      onClick={() => {
                        setFormData((prev) => ({
                          ...prev,
                          openToSuggestions: !prev.openToSuggestions,
                        }));
                        clearError("institutions");
                      }}
                    >
                      <span className="wiz-open-icon" aria-hidden="true">
                        <Sparkles size={16} strokeWidth={1.8} />
                      </span>
                      <span className="wiz-open-text">
                        <strong>I am open to suggestions</strong>
                        <small>
                          Let Pathway counsellors shortlist verified options matching your profile.
                        </small>
                      </span>
                      <span className="wiz-card-check" aria-hidden="true">
                        {formData.openToSuggestions && <Check size={14} strokeWidth={2.5} />}
                      </span>
                    </button>

                    {/* Institutions Results */}
                    <div className="wiz-inst-list" aria-label="Matching institutions">
                      {loadingInstitutions ? (
                        <div className="wiz-empty-state">
                          <Loader2 size={20} className="wiz-spinner" aria-hidden="true" />
                          <p>Checking verified institutions matching your preferences...</p>
                        </div>
                      ) : filteredInstitutions.length > 0 ? (
                        filteredInstitutions.map((inst) => {
                          const isSelected = formData.selectedInstitutions.includes(inst.name);
                          return (
                            <button
                              key={inst.id}
                              type="button"
                              aria-pressed={isSelected}
                              className={`wiz-inst-item ${isSelected ? "is-selected" : ""}`}
                              onClick={() => toggleInstitution(inst.name)}
                            >
                              <div className="wiz-inst-info">
                                <strong>{inst.name}</strong>
                                <span className="wiz-inst-loc">
                                  <MapPin size={12} strokeWidth={1.8} aria-hidden="true" />
                                  {[inst.city, inst.country].filter(Boolean).join(", ")}
                                </span>
                                {inst.matchingCourses.length > 0 && (
                                  <div className="wiz-inst-courses">
                                    {inst.matchingCourses.slice(0, 3).map((courseLabel) => (
                                      <span key={courseLabel} className="wiz-inst-tag">
                                        {courseLabel}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <span className="wiz-card-check" aria-hidden="true">
                                {isSelected && <Check size={14} strokeWidth={2.5} />}
                              </span>
                            </button>
                          );
                        })
                      ) : (
                        <div className="wiz-empty-state">
                          <p className="wiz-empty-title">
                            {instSearch.trim()
                              ? `No institutions matched "${instSearch.trim()}".`
                              : "No matching institutions listed yet for this combination."}
                          </p>
                          <p className="wiz-empty-desc">
                            Our counsellors maintain additional verified options offline. You can
                            continue with &ldquo;I am open to suggestions&rdquo; and we will share tailored recommendations.
                          </p>
                          {!formData.openToSuggestions && (
                            <button
                              type="button"
                              className="wiz-empty-cta"
                              onClick={() => {
                                setFormData((prev) => ({ ...prev, openToSuggestions: true }));
                                clearError("institutions");
                              }}
                            >
                              Choose &ldquo;I am open to suggestions&rdquo;
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {fieldErrors.institutions && (
                      <span className="enq-error-msg" role="alert">
                        {fieldErrors.institutions}
                      </span>
                    )}
                  </div>
                )}

                {/* ── STEP 5: PERSONAL DETAILS ── */}
                {step === 5 && (
                  <div>
                    <div className="wiz-context-pill">
                      <span>
                        {formData.stream} · {effectiveCourse} ·{" "}
                        {formData.studyPreference}
                      </span>
                    </div>
                    <h3 className="enq-form-title">Your personal details</h3>
                    <p className="enq-form-subtitle">
                      Share your contact information so a counsellor can reach out with tailored options.
                    </p>

                    <div className="enq-grid">
                      <div className="enq-field">
                        <label htmlFor="enq-firstname">First name *</label>
                        <div
                          className={`enq-input-wrap ${fieldErrors.firstName ? "is-invalid" : ""}`}
                        >
                          <User
                            size={16}
                            strokeWidth={1.7}
                            className="enq-field-icon"
                            aria-hidden="true"
                          />
                          <input
                            id="enq-firstname"
                            type="text"
                            required
                            maxLength={60}
                            autoComplete="given-name"
                            aria-invalid={Boolean(fieldErrors.firstName)}
                            placeholder="First name"
                            value={formData.firstName}
                            onChange={(e) => {
                              setFormData({ ...formData, firstName: e.target.value });
                              clearError("firstName");
                            }}
                          />
                        </div>
                        {fieldErrors.firstName && (
                          <span className="enq-error-msg" role="alert">
                            {fieldErrors.firstName}
                          </span>
                        )}
                      </div>

                      <div className="enq-field">
                        <label htmlFor="enq-lastname">Last name *</label>
                        <div
                          className={`enq-input-wrap ${fieldErrors.lastName ? "is-invalid" : ""}`}
                        >
                          <User
                            size={16}
                            strokeWidth={1.7}
                            className="enq-field-icon"
                            aria-hidden="true"
                          />
                          <input
                            id="enq-lastname"
                            type="text"
                            required
                            maxLength={60}
                            autoComplete="family-name"
                            aria-invalid={Boolean(fieldErrors.lastName)}
                            placeholder="Last name"
                            value={formData.lastName}
                            onChange={(e) => {
                              setFormData({ ...formData, lastName: e.target.value });
                              clearError("lastName");
                            }}
                          />
                        </div>
                        {fieldErrors.lastName && (
                          <span className="enq-error-msg" role="alert">
                            {fieldErrors.lastName}
                          </span>
                        )}
                      </div>

                      <div className="enq-field">
                        <label htmlFor="enq-phone">Contact number *</label>
                        <div
                          className={`enq-input-wrap ${fieldErrors.phone ? "is-invalid" : ""}`}
                        >
                          <Phone
                            size={16}
                            strokeWidth={1.7}
                            className="enq-field-icon"
                            aria-hidden="true"
                          />
                          <input
                            id="enq-phone"
                            type="tel"
                            required
                            maxLength={25}
                            autoComplete="tel"
                            aria-invalid={Boolean(fieldErrors.phone)}
                            placeholder="+91 98765 43210"
                            value={formData.phone}
                            onChange={(e) => {
                              setFormData({ ...formData, phone: e.target.value });
                              clearError("phone");
                            }}
                          />
                        </div>
                        {fieldErrors.phone && (
                          <span className="enq-error-msg" role="alert">
                            {fieldErrors.phone}
                          </span>
                        )}
                      </div>

                      <div className="enq-field">
                        <label htmlFor="enq-email">Email address (optional)</label>
                        <div
                          className={`enq-input-wrap ${fieldErrors.email ? "is-invalid" : ""}`}
                        >
                          <Mail
                            size={16}
                            strokeWidth={1.7}
                            className="enq-field-icon"
                            aria-hidden="true"
                          />
                          <input
                            id="enq-email"
                            type="email"
                            maxLength={180}
                            autoComplete="email"
                            aria-invalid={Boolean(fieldErrors.email)}
                            placeholder="you@example.com"
                            value={formData.email}
                            onChange={(e) => {
                              setFormData({ ...formData, email: e.target.value });
                              clearError("email");
                            }}
                          />
                        </div>
                        {fieldErrors.email && (
                          <span className="enq-error-msg" role="alert">
                            {fieldErrors.email}
                          </span>
                        )}
                      </div>

                      <div className="enq-field enq-full">
                        <label htmlFor="enq-message">Short enquiry message (optional)</label>
                        <div className="enq-input-wrap textarea-wrap">
                          <MessageSquare
                            size={16}
                            strokeWidth={1.7}
                            className="enq-field-icon top"
                            aria-hidden="true"
                          />
                          <textarea
                            id="enq-message"
                            rows={3}
                            maxLength={800}
                            placeholder="Tell us anything else you would like our counsellors to know..."
                            value={formData.message}
                            onChange={(e) =>
                              setFormData({ ...formData, message: e.target.value })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── STEP 6: AGE CONFIRMATION, PARENTAL CONSENT & SUBMIT ── */}
                {step === 6 && (
                  <div>
                    <h3 className="enq-form-title">Age confirmation &amp; consent</h3>
                    <p className="enq-form-subtitle">
                      Review your selection summary and confirm privacy consent to submit your application.
                    </p>

                    <div className="wiz-review-strip">
                      <span>
                        <strong>{formData.stream}</strong> · {effectiveCourse}
                      </span>
                      <span>
                        {formData.studyPreference === "Domestic"
                          ? "Domestic (India)"
                          : "International (Study Abroad)"}
                        {formData.preferredLocation
                          ? ` · ${formData.preferredLocation}`
                          : ""}
                      </span>
                      <span>
                        {formData.selectedInstitutions.length > 0
                          ? `${formData.selectedInstitutions.length} institution${
                              formData.selectedInstitutions.length > 1 ? "s" : ""
                            } selected`
                          : "Open to suggestions"}
                      </span>
                    </div>

                    {/* Age Confirmation — matching reference design */}
                    <div className="enq-age-section" style={{ marginTop: 14, paddingTop: 14 }}>
                      <div className="enq-age-title">
                        <span className="enq-green-dot" aria-hidden="true" />
                        <span>Applicant age confirmation *</span>
                      </div>
                      <div className="enq-age-radios">
                        <label className="enq-radio-label">
                          <input
                            type="radio"
                            name="ageGroup"
                            checked={!formData.isUnder18}
                            onChange={() => {
                              setFormData({
                                ...formData,
                                isUnder18: false,
                                guardianConsent: false,
                                guardianName: "",
                              });
                              clearError("guardianName");
                              clearError("guardianConsent");
                            }}
                          />
                          <span>I am 18 years or older</span>
                        </label>
                        <label className="enq-radio-label">
                          <input
                            type="radio"
                            name="ageGroup"
                            checked={formData.isUnder18}
                            onChange={() => setFormData({ ...formData, isUnder18: true })}
                          />
                          <span>Student is under 18 years old</span>
                        </label>
                      </div>
                    </div>

                    {formData.isUnder18 && (
                      <div className="enq-guardian-box">
                        <p className="enq-guardian-note">
                          Verifiable parent or legal guardian consent is required before we process
                          enquiries for students under 18.
                        </p>
                        <div className="enq-grid">
                          <div className="enq-field">
                            <label htmlFor="enq-guardian-name">
                              Parent / legal guardian full name *
                            </label>
                            <div
                              className={`enq-input-wrap ${
                                fieldErrors.guardianName ? "is-invalid" : ""
                              }`}
                            >
                              <User
                                size={16}
                                strokeWidth={1.7}
                                className="enq-field-icon"
                                aria-hidden="true"
                              />
                              <input
                                id="enq-guardian-name"
                                type="text"
                                maxLength={120}
                                aria-invalid={Boolean(fieldErrors.guardianName)}
                                placeholder="Guardian full name"
                                value={formData.guardianName}
                                onChange={(e) => {
                                  setFormData({ ...formData, guardianName: e.target.value });
                                  clearError("guardianName");
                                }}
                              />
                            </div>
                            {fieldErrors.guardianName && (
                              <span className="enq-error-msg" role="alert">
                                {fieldErrors.guardianName}
                              </span>
                            )}
                          </div>

                          <div className="enq-field">
                            <label htmlFor="enq-guardian-rel">Relationship *</label>
                            <div className="enq-input-wrap">
                              <select
                                id="enq-guardian-rel"
                                className="no-left-icon"
                                value={formData.guardianRelationship}
                                onChange={(e) =>
                                  setFormData({
                                    ...formData,
                                    guardianRelationship: e.target.value as
                                      | "Parent"
                                      | "Legal Guardian"
                                      | "Other",
                                  })
                                }
                              >
                                <option value="Parent">Parent</option>
                                <option value="Legal Guardian">Legal Guardian</option>
                                <option value="Other">Other</option>
                              </select>
                              <ChevronDown
                                size={16}
                                strokeWidth={1.8}
                                className="enq-select-chevron"
                                aria-hidden="true"
                              />
                            </div>
                          </div>
                        </div>

                        <label className="enq-checkbox-row" style={{ marginTop: "12px" }}>
                          <input
                            type="checkbox"
                            checked={formData.guardianConsent}
                            onChange={(e) => {
                              setFormData({ ...formData, guardianConsent: e.target.checked });
                              clearError("guardianConsent");
                            }}
                          />
                          <span>{GUARDIAN_CONSENT_TEXT}</span>
                        </label>
                        {fieldErrors.guardianConsent && (
                          <span className="enq-error-msg" role="alert">
                            {fieldErrors.guardianConsent}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Privacy & Marketing Consent */}
                    <div className="enq-consent-area">
                      <div className="enq-policy-row">
                        <button
                          ref={readPolicyBtnRef}
                          type="button"
                          className="enq-read-policy-btn"
                          onClick={() => setPolicyModalOpen(true)}
                        >
                          <span>Read Privacy Policy</span>
                          <ExternalLink size={14} strokeWidth={1.8} aria-hidden="true" />
                        </button>
                        {policyAcknowledged && (
                          <span className="enq-acknowledged-tag">
                            Policy summary acknowledged
                          </span>
                        )}
                      </div>

                      <label className="enq-checkbox-row">
                        <input
                          type="checkbox"
                          checked={formData.privacyConsent}
                          onChange={(e) => {
                            setFormData({ ...formData, privacyConsent: e.target.checked });
                            clearError("privacyConsent");
                          }}
                        />
                        <span>
                          {CONSENT_TEXT_ENQUIRY}{" "}
                          <Link href="/privacy-policy" className="enq-green-link">
                            Open Privacy Policy <ExternalLink size={12} aria-hidden="true" />
                          </Link>
                        </span>
                      </label>
                      {fieldErrors.privacyConsent && (
                        <span className="enq-error-msg" role="alert">
                          {fieldErrors.privacyConsent}
                        </span>
                      )}

                      <label className="enq-checkbox-row" style={{ marginTop: "10px" }}>
                        <input
                          type="checkbox"
                          checked={formData.marketingConsent}
                          onChange={(e) =>
                            setFormData({ ...formData, marketingConsent: e.target.checked })
                          }
                        />
                        <span>{MARKETING_CONSENT_TEXT}</span>
                      </label>
                    </div>

                    {turnstileSiteKey && (
                      <div style={{ marginTop: "14px" }}>
                        <div className="cf-turnstile" data-sitekey={turnstileSiteKey} />
                      </div>
                    )}

                    {submitError && (
                      <p role="status" className="enq-status-msg is-error">
                        {submitError}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Navigation Footer */}
              <div className="wiz-nav-footer">
                {step > 1 ? (
                  <button
                    type="button"
                    className="wiz-btn-back"
                    onClick={goBack}
                    disabled={submitting}
                  >
                    <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
                    <span>Back</span>
                  </button>
                ) : (
                  <span />
                )}

                {step < TOTAL_STEPS ? (
                  <button
                    type="button"
                    className="enq-submit-btn wiz-btn-next"
                    onClick={goNext}
                  >
                    <span>
                      {step === 4 &&
                      formData.selectedInstitutions.length === 0 &&
                      !formData.openToSuggestions
                        ? "Skip & Continue"
                        : "Continue"}
                    </span>
                    <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="enq-submit-btn wiz-btn-next"
                    disabled={submitting || !challengeToken}
                  >
                    <span>{submitting ? "Submitting..." : "Submit Enquiry"}</span>
                    <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
                  </button>
                )}
              </div>
            </>
          )}
        </form>
      </div>

      <PrivacyPolicyReaderModal
        open={policyModalOpen}
        onClose={() => {
          setPolicyModalOpen(false);
          requestAnimationFrame(() => readPolicyBtnRef.current?.focus());
        }}
        onAcknowledgeAndReturn={handleAcknowledgePolicy}
      />
    </section>
  );
}
