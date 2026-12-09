// Copyright 2026 Kayode Edoun
// Home page: the finding form, sample loader, and the AI analysis results.

"use client";

import { useEffect, useState } from "react";
import type { Analysis } from "@/lib/analysis";
import { sampleFindings } from "@/lib/samples";

type Severity = "Critical" | "High" | "Medium" | "Low";

// Stop waiting after this long so the page never spins forever.
const CLIENT_TIMEOUT_MS = 60_000;

// Turn an HTTP failure into a message a reviewer can act on.
function messageForStatus(status: number, serverMessage?: string): string {
  if (serverMessage) return serverMessage;
  switch (status) {
    case 401:
    case 403:
      return "Your session has expired or you don't have access. Reload the page and sign in to Vercel again.";
    case 413:
      return "The finding is too large. Shorten the description and try again.";
    case 429:
      return "Too many requests. Wait a moment and try again.";
    case 504:
      return "The analysis timed out. Please try again.";
    default:
      return status >= 500
        ? "The analysis service is temporarily unavailable. Please try again."
        : "The request could not be processed. Check the fields and try again.";
  }
}

export default function Home() {
  const [title, setTitle] = useState("");
  const [severity, setSeverity] = useState<Severity>("High");
  const [service, setService] = useState("AWS IAM");
  const [id, setId] = useState("TEST-001");
  const [description, setDescription] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Seconds since the current analysis started, shown while the model works.
  const [elapsed, setElapsed] = useState(0);
  // Severity that was submitted with the analysed finding, shown next to the assessed risk.
  const [submittedSeverity, setSubmittedSeverity] = useState<Severity | null>(
    null,
  );
  const [durationMs, setDurationMs] = useState<number | null>(null);

  function loadSample(index: number) {
    const { finding } = sampleFindings[index];
    setId(finding.id);
    setTitle(finding.title);
    setSeverity(finding.severity);
    setService(finding.service);
    setDescription(finding.description);
    setAnalysis(null);
    setError("");
  }

  useEffect(() => {
    if (!loading) return;
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [loading]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setElapsed(0);
    setLoading(true);
    setError("");
    setAnalysis(null);
    setDurationMs(null);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
    const started = Date.now();

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          severity,
          service,
          id,
          description,
        }),
        signal: controller.signal,
      });

      // Error pages from the platform (expired login, timeouts) may not be JSON.
      let data: { error?: string; analysis?: Analysis } | null = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (!response.ok) {
        throw new Error(messageForStatus(response.status, data?.error));
      }

      if (!data?.analysis || typeof data.analysis.summary !== "string") {
        throw new Error(
          "The server returned an unexpected response. Please try again.",
        );
      }

      setSubmittedSeverity(severity);
      setDurationMs(Date.now() - started);
      setAnalysis(data.analysis);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError(
          "The analysis took longer than 60 seconds and was stopped. Please try again.",
        );
      } else if (err instanceof TypeError) {
        // fetch throws TypeError on network failure, and also when an expired
        // Vercel sign-in redirects the API call to the login page.
        setError(
          "Couldn't reach the server. Check your connection, or reload the page in case your Vercel sign-in expired.",
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to analyze this finding.",
        );
      }
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <header className="mb-8">
        <p className="mb-2 text-sm font-semibold text-blue-600">
          CLOUD SECURITY · AI ADVISOR
        </p>
        <h1 className="text-3xl font-bold tracking-tight">
          Analyze a Security Finding
        </h1>
        <p className="mt-3 text-gray-600">
          Submit a synthetic cloud security finding to receive an explanation,
          verification steps, and prioritized remediation recommendations.
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-xl border p-6 shadow-sm"
      >
        <div>
          <p className="mb-2 text-sm font-medium text-gray-700">
            Try a sample finding
          </p>
          <div className="flex flex-wrap gap-2">
            {sampleFindings.map((sample, i) => (
              <button
                key={sample.label}
                type="button"
                disabled={loading}
                onClick={() => loadSample(i)}
                className="rounded-full border px-3 py-1 text-sm hover:bg-gray-50 disabled:opacity-60"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="title" className="mb-1 block font-medium">
            Finding title
          </label>
          <input
            id="title"
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. IAM role has excessive permissions"
            className="w-full rounded-md border px-3 py-2"
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="severity" className="mb-1 block font-medium">
              Severity
            </label>
            <select
              id="severity"
              value={severity}
              onChange={(e) => setSeverity(e.target.value as Severity)}
              className="w-full rounded-md border px-3 py-2"
            >
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div>
            <label htmlFor="service" className="mb-1 block font-medium">
              AWS service
            </label>
            <select
              id="service"
              value={service}
              onChange={(e) => setService(e.target.value)}
              className="w-full rounded-md border px-3 py-2"
            >
              <option>AWS IAM</option>
              <option>Amazon S3</option>
              <option>AWS CloudTrail</option>
              <option>Amazon EC2</option>
              <option>Amazon GuardDuty</option>
              <option>AWS Security Hub</option>
              <option>Amazon EKS</option>
              <option>Other AWS service</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="id" className="mb-1 block font-medium">
            Finding ID
          </label>
          <input
            id="id"
            required
            maxLength={100}
            value={id}
            onChange={(e) => setId(e.target.value)}
            className="w-full rounded-md border px-3 py-2"
          />
        </div>

        <div>
          <label htmlFor="description" className="mb-1 block font-medium">
            Finding description
          </label>
          <textarea
            id="description"
            required
            minLength={1}
            maxLength={3000}
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the suspected security issue and available evidence..."
            className="w-full rounded-md border px-3 py-2"
          />
          <p className="mt-1 text-sm text-gray-500">
            Do not include credentials, secrets, or sensitive production data.
          </p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <span className="inline-flex items-center justify-center gap-2">
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
              />
              Analyzing finding… {elapsed}s
            </span>
          ) : (
            "Analyze Security Finding"
          )}
        </button>

        {loading && (
          <p aria-live="polite" className="text-center text-sm text-gray-500">
            {elapsed < 25
              ? "AI analysis usually takes about 15 seconds."
              : "Taking longer than usual. Still working…"}
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-md bg-red-50 p-4 text-red-800"
          >
            <span>{error}</span>
            <button
              type="submit"
              className="shrink-0 text-sm font-semibold underline"
            >
              Try again
            </button>
          </div>
        )}
      </form>

      {analysis && (
        <section
          aria-live="polite"
          className="mt-8 space-y-6 rounded-xl border p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">AI Security Analysis</h2>
              {durationMs !== null && (
                <p className="text-xs text-gray-500">
                  Completed in {(durationMs / 1000).toFixed(1)} s
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {submittedSeverity && (
                <>
                  <span
                    className={`rounded-full px-3 py-1 font-semibold opacity-70 ${riskStyles[submittedSeverity]}`}
                  >
                    Submitted: {submittedSeverity}
                  </span>
                  <span aria-hidden="true" className="text-gray-400">
                    →
                  </span>
                </>
              )}
              <span
                className={`rounded-full px-3 py-1 font-semibold ${
                  riskStyles[analysis.assessedRisk]
                }`}
              >
                Assessed risk: {analysis.assessedRisk}
              </span>
            </div>
          </div>

          {submittedSeverity && submittedSeverity !== analysis.assessedRisk && (
            <p className="rounded-md bg-blue-50 p-3 text-sm text-blue-900">
              The advisor rated this finding{" "}
              <strong>{analysis.assessedRisk}</strong> instead of the submitted{" "}
              <strong>{submittedSeverity}</strong>. See the rationale below.
            </p>
          )}

          <p className="leading-7">{analysis.summary}</p>
          <p className="text-sm text-gray-600">{analysis.riskRationale}</p>

          <List title="Potential impact" items={analysis.potentialImpact} />

          <div className="grid gap-6 sm:grid-cols-2">
            <List
              title="Verified from the finding"
              items={analysis.verifiedFacts}
            />
            <List title="Assumptions to confirm" items={analysis.assumptions} />
          </div>

          {analysis.evidenceToVerify.length > 0 && (
            <div>
              <h3 className="mb-2 font-semibold">Evidence to verify</h3>
              <p className="mb-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                AI-generated commands are untrusted. Review each one before running it, and run it only in a sandbox or non-production AWS account with read-only credentials.
              </p>
              <ul className="space-y-2">
                {analysis.evidenceToVerify.map((item, i) => {
                  const mayChangeResources =
                    /\b(create|delete|put|update|attach|detach|remove|add|modify|terminate|start|stop|enable|disable|grant|revoke|associate|disassociate|replace|restore|import|export|write|execute|invoke|set|apply|patch)\b/i.test(
                      item.howTo,
                    );

                  return (
                    <li
                      key={i}
                      className={`rounded-md border bg-gray-50 p-3 ${
                        mayChangeResources
                          ? "border-red-500"
                          : "border-transparent"
                      }`}
                    >
                      <p className="font-medium">{item.check}</p>
                      <p className="mt-1 break-words font-mono text-sm text-gray-700">
                        {item.howTo}
                      </p>
                      {mayChangeResources && (
                        <p className="mt-2 text-sm font-medium text-red-800">
                          This command can change resources. Don’t run it to verify a finding.
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div>
            <h3 className="mb-2 font-semibold">
              Remediation steps (in priority order)
            </h3>
            <ol className="space-y-3">
              {analysis.remediationSteps.map((step, i) => (
                <li key={i} className="rounded-md border p-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium">
                      {i + 1}. {step.action}
                    </p>
                    <span className="shrink-0 text-xs text-gray-500">
                      Effort: {step.effort}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-gray-600">{step.rationale}</p>
                </li>
              ))}
            </ol>
          </div>

          <List
            title="How to confirm the fix"
            items={analysis.validationSteps}
          />

          <p className="border-t pt-4 text-sm text-gray-500">
            AI-generated recommendations require human review. No live AWS
            environment was inspected by this demo.
          </p>
        </section>
      )}
    </main>
  );
}

const riskStyles: Record<Analysis["assessedRisk"], string> = {
  Critical: "bg-red-100 text-red-800",
  High: "bg-orange-100 text-orange-800",
  Medium: "bg-yellow-100 text-yellow-800",
  Low: "bg-green-100 text-green-800",
};

function List({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <ul className="list-disc space-y-1 pl-5">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
