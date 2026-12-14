from __future__ import annotations

import uuid
from typing import Dict, List

from .scoring import compute_scores, verify_and_enrich_payload
from .schemas import (
    AdaptiveMCQ,
    BriefAnalysisResponse,
    BriefSections,
    ClientQuestion,
    ContradictionAlert,
    DeliverableChecklistItem,
    LLMAnalysisPayload,
    PipelineStepTrace,
    RequirementItem,
    StakeholderItem,
    VagueTermFlag,
)

SAMPLE_REQUESTS: List[Dict[str, str]] = [
    {
        "id": "customer-portal",
        "label": "Customer Portal (Deck Slide 1)",
        "tag": "Vague Scope",
        "text": (
            "We need something for the customer portal, maybe with login and notifications. "
            "Should be scalable and probably mobile too. Let's get a modern, simple version out ASAP."
        ),
    },
    {
        "id": "ecommerce-contradiction",
        "label": "E-Commerce Contradiction (Deck Slides 4 & 6)",
        "tag": "Contradiction Alert",
        "text": (
            "Build an ecommerce website like Amazon with multi-vendor checkout, Stripe or Razorpay "
            "payments, product catalog, and admin dashboard. Needs to be modern and fast. "
            "Our total budget is ₹5,000 and we need everything launched in 2 days."
        ),
    },
    {
        "id": "accounting-website",
        "label": "Accounting Firm Website",
        "tag": "Missing Decisions",
        "text": (
            "We need a modern website quickly for our accounting firm, with contact forms, "
            "services info, and client onboarding."
        ),
    },
]


def build_demo_analysis(raw_request: str) -> BriefAnalysisResponse:
    """
    Deterministic preview analyzer used ONLY when no Gemini API key is configured.
    Strictly preserves zero-assumption rules and cites exact phrases from raw_request.
    """
    lower = raw_request.lower()

    if "amazon" in lower or "ecommerce" in lower or "₹5,000" in lower:
        payload = _demo_ecommerce(raw_request)
    elif "accounting" in lower or "modern website quickly" in lower:
        payload = _demo_accounting(raw_request)
    else:
        payload = _demo_customer_portal(raw_request)

    payload = verify_and_enrich_payload(raw_request, payload)
    overall, label, dimensions = compute_scores(payload)

    return BriefAnalysisResponse(
        analysis_id=f"demo-{uuid.uuid4().hex[:8]}",
        raw_request=raw_request,
        readiness_score=overall,
        readiness_label=label,
        dimensions=dimensions,
        engine_used="Demo Preview",
        conversation_engine="Demo Preview",
        is_demo_mode=True,
        pipeline_trace=[
            PipelineStepTrace(
                step="Classify",
                status="demo",
                provider="Local Preview",
                duration_ms=12,
                summary=f"Classified as {payload.project_type}",
            ),
            PipelineStepTrace(
                step="Extract",
                status="demo",
                provider="Local Preview",
                duration_ms=18,
                summary=f"Extracted {len(payload.requirements)} items with quote grounding",
            ),
            PipelineStepTrace(
                step="Generate Questions",
                status="demo",
                provider="Local Preview",
                duration_ms=14,
                summary=f"Generated {len(payload.adaptive_mcqs)} Adaptive MCQs & {len(payload.client_questions)} client questions",
            ),
            PipelineStepTrace(
                step="Validate",
                status="demo",
                provider="Local Preview",
                duration_ms=9,
                summary=f"Found {len(payload.contradictions)} contradiction alerts & {len(payload.vague_terms)} vague terms",
            ),
        ],
        **payload.model_dump(),
    )


def _demo_customer_portal(raw_request: str) -> LLMAnalysisPayload:
    return LLMAnalysisPayload(
        project_type="Customer Portal / Web & Mobile SaaS",
        recommended_platforms=["Website", "Mobile App", "SaaS"],
        requirements=[
            RequirementItem(
                id="req-1",
                title="Customer portal core application",
                category="deliverable",
                status="confirmed",
                quote="customer portal",
                rationale="Explicitly requested as the primary product.",
                vague_terms=["something"],
            ),
            RequirementItem(
                id="req-2",
                title="User authentication (login)",
                category="feature",
                status="unclear",
                quote="maybe with login",
                rationale="Prefixed with 'maybe'; authentication method (email, SSO, OTP) and role permissions are unsettled.",
                vague_terms=["maybe"],
            ),
            RequirementItem(
                id="req-3",
                title="Notifications system",
                category="feature",
                status="unclear",
                quote="notifications",
                rationale="Channel (email, SMS, in-app, push) and trigger events are not specified.",
                vague_terms=[],
            ),
            RequirementItem(
                id="req-4",
                title="Mobile platform support",
                category="technical",
                status="unclear",
                quote="probably mobile too",
                rationale="Tentative ('probably'); unclear if responsive web, PWA, or native iOS/Android app is required.",
                vague_terms=["probably"],
            ),
            RequirementItem(
                id="req-5",
                title="Scalability & aesthetic expectations",
                category="constraint",
                status="unclear",
                quote="Should be scalable",
                rationale="No user concurrency target, SLA, or design benchmark provided for 'modern, simple'.",
                vague_terms=["scalable", "modern", "simple"],
            ),
            RequirementItem(
                id="req-6",
                title="Target launch date & milestones",
                category="timeline",
                status="missing",
                quote=None,
                rationale="Only 'ASAP' is mentioned with no calendar deadline.",
                vague_terms=["ASAP"],
            ),
            RequirementItem(
                id="req-7",
                title="Approved budget range",
                category="budget",
                status="missing",
                quote=None,
                rationale="No budget ceiling or pricing model stated.",
                vague_terms=[],
            ),
            RequirementItem(
                id="req-8",
                title="Decision-maker & content owner",
                category="stakeholder",
                status="missing",
                quote=None,
                rationale="No Product Owner, Content Provider, or Technical Reviewer named.",
                vague_terms=[],
            ),
        ],
        vague_terms=[
            VagueTermFlag(
                term="something",
                why_ambiguous="Does not define exact portal modules or user workflows.",
                suggested_clarification="What 3 actions must a customer complete on the portal?",
            ),
            VagueTermFlag(
                term="ASAP",
                why_ambiguous="No concrete deadline or launch window.",
                suggested_clarification="What exact target date are you aiming to launch v1?",
            ),
        ],
        contradictions=[],
        stakeholder_review=[
            StakeholderItem(
                role="Product Owner / Decision-Maker",
                status="missing",
                owner="To be confirmed",
                notes="Missing final sign-off owner for scope and launch approval.",
            ),
            StakeholderItem(
                role="Content Provider",
                status="missing",
                owner="To be confirmed",
                notes="Unclear who supplies portal copy, branding, and help docs.",
            ),
            StakeholderItem(
                role="Technical Reviewer",
                status="missing",
                owner="To be confirmed",
                notes="Needed to confirm auth, hosting, and scalability targets.",
            ),
        ],
        adaptive_mcqs=[
            AdaptiveMCQ(
                id="mcq-1",
                question="How should customers access the portal on mobile?",
                category="technical",
                priority="critical",
                why_it_matters="Native apps double timeline and cost compared to a responsive web portal.",
                options=[
                    "Responsive Web App (Desktop + Mobile Browser)",
                    "Progressive Web App (PWA)",
                    "Native iOS & Android Apps + Web",
                    "Desktop Web Only for v1",
                ],
                target_dimension="technical_fit",
            ),
            AdaptiveMCQ(
                id="mcq-2",
                question="Which login & authentication method is required for v1?",
                category="feature",
                priority="high",
                why_it_matters="Settles the 'maybe with login' ambiguity and defines security scope.",
                options=[
                    "Email + Password + Magic Link",
                    "Google / OAuth SSO",
                    "Phone OTP Login",
                    "No login needed for v1",
                ],
                target_dimension="requirements",
            ),
            AdaptiveMCQ(
                id="mcq-3",
                question="What is the target delivery timeline?",
                category="timeline",
                priority="critical",
                why_it_matters="Replaces 'ASAP' with an actionable sprint schedule.",
                options=[
                    "2-3 weeks (Focused MVP)",
                    "4-6 weeks (Standard v1)",
                    "8-12 weeks (Full Portal + Mobile)",
                ],
                target_dimension="timeline",
            ),
            AdaptiveMCQ(
                id="mcq-4",
                question="Who will act as the single decision-maker & content owner?",
                category="stakeholder",
                priority="high",
                why_it_matters="Prevents approval bottlenecks during design and UAT.",
                options=[
                    "Client Founder / PM handles both",
                    "Client PM + Agency writes copy",
                    "Dedicated internal ops lead",
                ],
                target_dimension="stakeholders",
            ),
        ],
        client_questions=[
            ClientQuestion(
                id="cq-1",
                priority="critical",
                question="Should v1 launch as a responsive web portal or do you also require native iOS/Android apps?",
                reason="Resolves 'probably mobile too' which heavily impacts budget and timeline.",
                target_field="Platform & Technical Preferences",
            ),
            ClientQuestion(
                id="cq-2",
                priority="critical",
                question="Is user login mandatory for launch, and which notification channels (email, SMS, push, in-app) are needed?",
                reason="Clarifies 'maybe with login and notifications'.",
                target_field="Core Features",
            ),
            ClientQuestion(
                id="cq-3",
                priority="high",
                question="What is your target launch date and allocated budget range?",
                reason="Replaces 'ASAP' with measurable constraints.",
                target_field="Timeline & Budget",
            ),
            ClientQuestion(
                id="cq-4",
                priority="medium",
                question="Who is the primary decision-maker for approvals and who will provide portal content/branding?",
                reason="Establishes stakeholder ownership and definition of done.",
                target_field="Stakeholders",
            ),
        ],
        deliverables_checklist=[
            DeliverableChecklistItem(
                id="del-1",
                title="Customer Portal core interface (exact modules to be confirmed)",
                status="confirmed",
                quote="customer portal",
            ),
            DeliverableChecklistItem(
                id="del-2",
                title="Authentication & login flow (To be confirmed: method & roles)",
                status="to_be_confirmed",
                quote="maybe with login",
            ),
            DeliverableChecklistItem(
                id="del-3",
                title="Notification workflow (To be confirmed: email / push / in-app)",
                status="to_be_confirmed",
                quote="notifications",
            ),
            DeliverableChecklistItem(
                id="del-4",
                title="Mobile experience / native app scope (To be confirmed)",
                status="to_be_confirmed",
                quote="probably mobile too",
            ),
        ],
        brief=BriefSections(
            overview=(
                "Build a customer portal application. Core scope, authentication, notification "
                "channels, and mobile delivery format remain To be confirmed with the client."
            ),
            objectives=[
                "Deliver a customer-facing portal (confirmed goal; specific user journeys To be confirmed).",
                "Establish clear authentication, notification, and platform targets before build kickoff.",
            ],
            scope=[
                "Customer portal web experience (Confirmed: 'customer portal')",
                "Login / authentication (To be confirmed: 'maybe with login')",
                "Notifications (To be confirmed: channel & triggers)",
                "Mobile support (To be confirmed: 'probably mobile too')",
            ],
            timeline="To be confirmed ('ASAP' stated without target date)",
            budget="To be confirmed",
            stakeholders_and_responsibilities="To be confirmed",
            technical_preferences="To be confirmed (scalability & mobile format unspecified)",
            out_of_scope_or_risks=[
                "Unsettled login & mobile decisions could double delivery effort if added mid-sprint.",
            ],
        ),
    )


def _demo_ecommerce(raw_request: str) -> LLMAnalysisPayload:
    return LLMAnalysisPayload(
        project_type="E-Commerce Marketplace Platform",
        recommended_platforms=["Website", "SaaS"],
        requirements=[
            RequirementItem(
                id="req-1",
                title="E-commerce website with product catalog",
                category="deliverable",
                status="confirmed",
                quote="ecommerce website",
                rationale="Explicitly requested as the core deliverable.",
                vague_terms=[],
            ),
            RequirementItem(
                id="req-2",
                title="Multi-vendor checkout & admin dashboard",
                category="feature",
                status="confirmed",
                quote="multi-vendor checkout, Stripe or Razorpay payments, product catalog, and admin dashboard",
                rationale="Specific functional modules named, though gateway choice is still open.",
                vague_terms=[],
            ),
            RequirementItem(
                id="req-3",
                title="Payment gateway selection (Stripe vs Razorpay)",
                category="technical",
                status="unclear",
                quote="Stripe or Razorpay payments",
                rationale="Two providers listed with 'or'; final gateway and settlement currency not settled.",
                vague_terms=[],
            ),
            RequirementItem(
                id="req-4",
                title="Amazon-scale scope vs. budget/timeline",
                category="constraint",
                status="unclear",
                quote="like Amazon",
                rationale="'Like Amazon' implies massive marketplace complexity incompatible with ₹5,000 / 2 days.",
                vague_terms=["like Amazon", "modern", "fast"],
            ),
            RequirementItem(
                id="req-5",
                title="Stated budget constraint",
                category="budget",
                status="confirmed",
                quote="total budget is ₹5,000",
                rationale="Explicitly stated, though flagged as a critical contradiction against scope.",
                vague_terms=[],
            ),
            RequirementItem(
                id="req-6",
                title="Stated launch timeline",
                category="timeline",
                status="confirmed",
                quote="launched in 2 days",
                rationale="Explicitly stated, though flagged as a critical feasibility contradiction.",
                vague_terms=[],
            ),
            RequirementItem(
                id="req-7",
                title="Vendor onboarding & content ownership",
                category="stakeholder",
                status="missing",
                quote=None,
                rationale="No decision-maker, catalog provider, or legal/tax owner identified.",
                vague_terms=[],
            ),
        ],
        vague_terms=[],
        contradictions=[
            ContradictionAlert(
                id="con-1",
                severity="critical",
                title="Critical Scope vs. Budget & Timeline Mismatch",
                summary="Building an Amazon-like multi-vendor e-commerce platform with admin dashboard in 2 days for ₹5,000 is not feasible for custom development.",
                conflicting_quotes=[
                    "ecommerce website like Amazon with multi-vendor checkout",
                    "total budget is ₹5,000",
                    "launched in 2 days",
                ],
                recommendation="Propose either a no-code/Shopify single-vendor starter within adjusted budget/timeline or re-scope to a phased 4-6 week custom MVP.",
            )
        ],
        stakeholder_review=[
            StakeholderItem(
                role="Product Owner",
                status="missing",
                owner="To be confirmed",
                notes="Must approve scope reduction or budget/timeline revision.",
            ),
            StakeholderItem(
                role="Content & Catalog Provider",
                status="missing",
                owner="To be confirmed",
                notes="Product photos, pricing, and vendor KYC rules are unassigned.",
            ),
        ],
        adaptive_mcqs=[
            AdaptiveMCQ(
                id="mcq-eco-1",
                question="Which payment gateway do you plan to integrate?",
                category="technical",
                priority="critical",
                why_it_matters="Settles 'Stripe or Razorpay' before checkout engineering begins.",
                options=["Razorpay (India INR)", "Stripe (Global)", "Both Stripe & Razorpay", "Other"],
                target_dimension="technical_fit",
            ),
            AdaptiveMCQ(
                id="mcq-eco-2",
                question="Given the ₹5,000 / 2-day constraint, how should we re-align scope?",
                category="budget",
                priority="critical",
                why_it_matters="Resolves the critical contradiction before committing to delivery.",
                options=[
                    "Single-vendor Shopify / WooCommerce starter + revised timeline",
                    "Increase budget & timeline to 4-6 week custom MVP",
                    "Clickable UI prototype only in 2 days",
                ],
                target_dimension="scope_clarity",
            ),
        ],
        client_questions=[
            ClientQuestion(
                id="cq-eco-1",
                priority="critical",
                question="A custom multi-vendor marketplace cannot be built in 2 days for ₹5,000—would you prefer a single-store template launch or an adjusted budget & 4-6 week timeline?",
                reason="Directly resolves the critical feasibility contradiction.",
                target_field="Budget, Scope & Timeline",
            ),
            ClientQuestion(
                id="cq-eco-2",
                priority="high",
                question="Which single payment gateway should we integrate first: Razorpay or Stripe?",
                reason="Clears the 'Stripe or Razorpay' choice.",
                target_field="Payment Integration",
            ),
        ],
        deliverables_checklist=[
            DeliverableChecklistItem(
                id="del-e1",
                title="E-commerce storefront & product catalog",
                status="confirmed",
                quote="product catalog",
            ),
            DeliverableChecklistItem(
                id="del-e2",
                title="Admin dashboard",
                status="confirmed",
                quote="admin dashboard",
            ),
            DeliverableChecklistItem(
                id="del-e3",
                title="Multi-vendor checkout (To be confirmed pending feasibility review)",
                status="to_be_confirmed",
                quote="multi-vendor checkout",
            ),
            DeliverableChecklistItem(
                id="del-e4",
                title="Payment gateway integration (To be confirmed: Stripe vs Razorpay)",
                status="to_be_confirmed",
                quote="Stripe or Razorpay payments",
            ),
        ],
        brief=BriefSections(
            overview="E-commerce website with product catalog and admin dashboard. Multi-vendor scope, payment gateway choice, and feasibility alignment require urgent confirmation.",
            objectives=[
                "Launch an online store with product catalog and admin management.",
                "Resolve budget/timeline mismatch before execution.",
            ],
            scope=[
                "Product catalog & storefront (Confirmed)",
                "Admin dashboard (Confirmed)",
                "Multi-vendor checkout (To be confirmed after scope alignment)",
            ],
            timeline="2 days (Stated — Contradiction Review Alert raised)",
            budget="₹5,000 (Stated — Contradiction Review Alert raised)",
            stakeholders_and_responsibilities="To be confirmed",
            technical_preferences="To be confirmed (Stripe vs Razorpay)",
            out_of_scope_or_risks=[
                "CRITICAL: ₹5,000 budget and 2-day deadline conflict with Amazon-like multi-vendor scope.",
            ],
        ),
    )


def _demo_accounting(raw_request: str) -> LLMAnalysisPayload:
    return LLMAnalysisPayload(
        project_type="Business Website & Client Onboarding",
        recommended_platforms=["Website"],
        requirements=[
            RequirementItem(
                id="req-a1",
                title="Accounting firm website",
                category="deliverable",
                status="confirmed",
                quote="website quickly for our accounting firm",
                rationale="Core website deliverable for an accounting business is clear.",
                vague_terms=["modern", "quickly"],
            ),
            RequirementItem(
                id="req-a2",
                title="Contact forms, services info, client onboarding",
                category="feature",
                status="confirmed",
                quote="contact forms, services info, and client onboarding",
                rationale="Three core functional areas stated, though onboarding depth needs definition.",
                vague_terms=[],
            ),
            RequirementItem(
                id="req-a3",
                title="Mobile responsiveness",
                category="technical",
                status="confirmed",
                quote="look clean on phones",
                rationale="Mobile-responsive web layout is explicitly requested.",
                vague_terms=["clean"],
            ),
            RequirementItem(
                id="req-a4",
                title="Copywriting & content responsibility",
                category="responsibility",
                status="unclear",
                quote="Not sure who will write the copy yet",
                rationale="Explicitly unresolved by the client.",
                vague_terms=[],
            ),
            RequirementItem(
                id="req-a5",
                title="Exact page count & onboarding workflow",
                category="deliverable",
                status="missing",
                quote=None,
                rationale="Page count and whether 'client onboarding' is a form or document portal is missing.",
                vague_terms=[],
            ),
            RequirementItem(
                id="req-a6",
                title="Launch deadline & budget",
                category="timeline",
                status="missing",
                quote=None,
                rationale="'Quickly' is stated without a target date or budget.",
                vague_terms=["quickly"],
            ),
        ],
        vague_terms=[],
        contradictions=[],
        stakeholder_review=[
            StakeholderItem(
                role="Content Provider",
                status="unclear",
                owner="To be confirmed",
                notes="Client stated: 'Not sure who will write the copy yet'.",
            ),
            StakeholderItem(
                role="Decision Maker",
                status="missing",
                owner="To be confirmed",
                notes="No named partner or sign-off reviewer.",
            ),
        ],
        adaptive_mcqs=[
            AdaptiveMCQ(
                id="mcq-acc-1",
                question="What does 'client onboarding' need to support in v1?",
                category="feature",
                priority="critical",
                why_it_matters="Distinguishes a simple intake form from a secure tax-document upload portal.",
                options=[
                    "Intake form + email notification",
                    "Intake form + Calendly booking",
                    "Secure portal with document upload & login",
                ],
                target_dimension="requirements",
            ),
            AdaptiveMCQ(
                id="mcq-acc-2",
                question="Who will provide the website copy and service descriptions?",
                category="responsibility",
                priority="high",
                why_it_matters="Resolves the copywriting blocker before design starts.",
                options=[
                    "Client team will write & deliver copy",
                    "Builder / copywriter drafts copy (add-on)",
                    "AI draft reviewed by firm partner",
                ],
                target_dimension="stakeholders",
            ),
        ],
        client_questions=[
            ClientQuestion(
                id="cq-acc-1",
                priority="critical",
                question="How many total pages do you need, and should 'client onboarding' be an intake form or a secure document-upload portal?",
                reason="Defines exact deliverables and security requirements.",
                target_field="Pages & Onboarding Scope",
            ),
            ClientQuestion(
                id="cq-acc-2",
                priority="high",
                question="Who will provide the written copy, and what is your target launch date?",
                reason="Resolves copy ownership and 'quickly'.",
                target_field="Responsibilities & Timeline",
            ),
        ],
        deliverables_checklist=[
            DeliverableChecklistItem(
                id="del-a1",
                title="Mobile-responsive accounting firm website",
                status="confirmed",
                quote="look clean on phones",
            ),
            DeliverableChecklistItem(
                id="del-a2",
                title="Services information section & contact forms",
                status="confirmed",
                quote="contact forms, services info",
            ),
            DeliverableChecklistItem(
                id="del-a3",
                title="Client onboarding flow (To be confirmed: form vs. secure portal)",
                status="to_be_confirmed",
                quote="client onboarding",
            ),
            DeliverableChecklistItem(
                id="del-a4",
                title="Website copywriting ownership (To be confirmed)",
                status="to_be_confirmed",
                quote="Not sure who will write the copy yet",
            ),
        ],
        brief=BriefSections(
            overview="Mobile-responsive website for an accounting firm featuring services info, contact forms, and client onboarding. Copy ownership, page count, and exact deadline remain To be confirmed.",
            objectives=[
                "Present accounting services clearly on desktop and mobile.",
                "Capture leads via contact forms and streamline client onboarding.",
            ],
            scope=[
                "Mobile-responsive web design (Confirmed: 'look clean on phones')",
                "Services information & contact forms (Confirmed)",
                "Client onboarding flow (To be confirmed: depth & security level)",
            ],
            timeline="To be confirmed ('quickly' stated without date)",
            budget="To be confirmed",
            stakeholders_and_responsibilities="Copywriting owner: To be confirmed ('Not sure who will write the copy yet')",
            technical_preferences="Mobile-responsive website (stack To be confirmed)",
            out_of_scope_or_risks=[
                "Delivery may stall if copywriting ownership is not assigned early.",
            ],
        ),
    )
