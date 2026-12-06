from __future__ import annotations

import re
from typing import Dict, List, Tuple

from .schemas import (
    BriefAnalysisResponse,
    DimensionScores,
    LLMAnalysisPayload,
    MCQAnswerSubmission,
    RequirementItem,
    VagueTermFlag,
)

COMMON_VAGUE_TERMS: Dict[str, Tuple[str, str]] = {
    "modern": (
        "Subjective aesthetic term with no reference designs, layout specs, or brand guidelines.",
        "Share 2-3 reference websites or specify design system / branding constraints.",
    ),
    "simple": (
        "Ambiguous complexity boundary—what feels simple to a user may require complex backend workflows.",
        "List the exact core user flows needed for v1 vs. deferred features.",
    ),
    "asap": (
        "Relative urgency with no calendar deadline, milestone dates, or launch window.",
        "Specify a target launch date or hard external milestone.",
    ),
    "quickly": (
        "Undefined delivery speed without sprint count or target launch date.",
        "Define target launch date and whether a phased MVP is acceptable.",
    ),
    "scalable": (
        "No concrete concurrency, user volume, SLA, or growth targets specified.",
        "Specify expected active users at launch and 12-month growth targets.",
    ),
    "maybe": (
        "Unsettled decision—unclear if this feature is in v1 scope or optional.",
        "Confirm whether this item is required for v1 or deferred to Phase 2.",
    ),
    "probably": (
        "Tentative requirement that could alter architecture and budget if included.",
        "Decide whether this platform/feature is mandatory for launch.",
    ),
    "something": (
        "Vague placeholder instead of a defined product or deliverable.",
        "Clarify the exact deliverable type and core user problem.",
    ),
    "user-friendly": (
        "Unmeasurable usability claim without accessibility or device targets.",
        "Define target user personas, primary devices, and accessibility requirements.",
    ),
    "like amazon": (
        "Broad marketplace benchmark implying massive multi-vendor, catalog, and logistics scope.",
        "Specify the exact subset of e-commerce features required for MVP.",
    ),
    "amazon-like": (
        "Broad marketplace benchmark implying massive multi-vendor, catalog, and logistics scope.",
        "Specify the exact subset of e-commerce features required for MVP.",
    ),
}


def ground_quote(raw_request: str, quote: str | None) -> str | None:
    """Verify quote appears in raw_request (case-insensitive recovery if needed)."""
    if not quote:
        return None
    cleaned = quote.strip().strip('"').strip("'")
    if not cleaned:
        return None
    if cleaned in raw_request:
        return cleaned
    idx = raw_request.lower().find(cleaned.lower())
    if idx != -1:
        return raw_request[idx : idx + len(cleaned)]
    return None


def verify_and_enrich_payload(
    raw_request: str, payload: LLMAnalysisPayload
) -> LLMAnalysisPayload:
    """Ground quotes against original text and ensure common vague terms are flagged."""
    grounded_reqs: List[RequirementItem] = []
    for req in payload.requirements:
        if req.status == "missing":
            req.quote = None
        else:
            req.quote = ground_quote(raw_request, req.quote)
        grounded_reqs.append(req)
    payload.requirements = grounded_reqs

    existing_terms = {v.term.lower() for v in payload.vague_terms}
    for term, (why, clarification) in COMMON_VAGUE_TERMS.items():
        pattern = re.compile(rf"\b{re.escape(term)}\b", re.IGNORECASE)
        match = pattern.search(raw_request)
        if match and term.lower() not in existing_terms:
            payload.vague_terms.append(
                VagueTermFlag(
                    term=match.group(0),
                    why_ambiguous=why,
                    suggested_clarification=clarification,
                )
            )
            existing_terms.add(term.lower())

    for item in payload.deliverables_checklist:
        if item.quote:
            item.quote = ground_quote(raw_request, item.quote)

    return payload


def _score_bucket(
    reqs: List[RequirementItem],
    categories: Tuple[str, ...],
    base_floor: int = 20,
) -> int:
    relevant = [r for r in reqs if r.category in categories]
    if not relevant:
        return base_floor
    points = 0.0
    for r in relevant:
        if r.status == "confirmed":
            points += 1.0
        elif r.status == "unclear":
            points += 0.42
        else:
            points += 0.05
    ratio = points / len(relevant)
    return max(10, min(98, int(round(15 + ratio * 83))))


def compute_scores(payload: LLMAnalysisPayload) -> Tuple[int, str, DimensionScores]:
    reqs = payload.requirements
    answered_bonus = sum(
        6 for mcq in payload.adaptive_mcqs if mcq.answered_value is not None
    )
    vague_penalty = min(18, len(payload.vague_terms) * 3)
    critical_contradictions = sum(
        1 for c in payload.contradictions if c.severity == "critical"
    )
    warning_contradictions = sum(
        1 for c in payload.contradictions if c.severity == "warning"
    )
    contradiction_penalty = critical_contradictions * 14 + warning_contradictions * 6

    scope_clarity = _score_bucket(reqs, ("deliverable", "constraint"), 25)
    requirements_score = _score_bucket(reqs, ("feature", "deliverable"), 25)

    stakeholder_score = _score_bucket(reqs, ("stakeholder", "responsibility"), 20)
    if payload.stakeholder_review:
        confirmed_s = sum(
            1 for s in payload.stakeholder_review if s.status == "confirmed"
        )
        unclear_s = sum(1 for s in payload.stakeholder_review if s.status == "unclear")
        s_ratio = (confirmed_s + 0.4 * unclear_s) / len(payload.stakeholder_review)
        stakeholder_score = max(
            stakeholder_score, int(round(18 + s_ratio * 78))
        )

    timeline_score = _score_bucket(reqs, ("timeline", "budget"), 18)
    technical_score = _score_bucket(reqs, ("technical", "constraint"), 22)

    scope_clarity = max(8, min(98, scope_clarity - vague_penalty // 2 + answered_bonus // 2))
    requirements_score = max(10, min(98, requirements_score + answered_bonus // 2))
    timeline_score = max(5, min(98, timeline_score - contradiction_penalty // 2))

    dimensions = DimensionScores(
        scope_clarity=scope_clarity,
        requirements=requirements_score,
        stakeholders=stakeholder_score,
        timeline=timeline_score,
        technical_fit=technical_score,
    )

    weighted = (
        dimensions.scope_clarity * 0.25
        + dimensions.requirements * 0.25
        + dimensions.stakeholders * 0.18
        + dimensions.timeline * 0.17
        + dimensions.technical_fit * 0.15
    )
    overall = max(8, min(98, int(round(weighted - contradiction_penalty * 0.5))))

    if overall >= 80:
        label = "Great readiness"
    elif overall >= 60:
        label = "Moderate readiness"
    elif overall >= 40:
        label = "Needs clarification"
    else:
        label = "High ambiguity risk"

    return overall, label, dimensions


def apply_mcq_answers(
    analysis: BriefAnalysisResponse, answers: List[MCQAnswerSubmission]
) -> BriefAnalysisResponse:
    """Update requirements and brief fields strictly from explicit user MCQ selections."""
    updated = analysis.model_copy(deep=True)
    answer_map = {a.mcq_id: a.selected_option.strip() for a in answers if a.selected_option.strip()}

    for mcq in updated.adaptive_mcqs:
        if mcq.id not in answer_map:
            continue
        selected = answer_map[mcq.id]
        mcq.answered_value = selected

        # Promote matching unclear/missing requirement or append confirmed entry
        matched_req = next(
            (
                r for r in updated.requirements
                if r.id == mcq.requirement_id
            ),
            None,
        ) or next(
            (
                r
                for r in updated.requirements
                if r.category == mcq.category and r.status != "confirmed"
            ),
            None,
        )
        if matched_req:
            matched_req.status = "confirmed"
            matched_req.rationale = (
                f"Confirmed by user via Adaptive Q&A: \"{selected}\". "
                f"(Original status resolved)"
            )
            if not matched_req.quote:
                matched_req.quote = f"Confirmed in Q&A: {selected}"
        else:
            updated.requirements.append(
                RequirementItem(
                    id=f"req-qa-{mcq.id}",
                    title=f"{mcq.category.title()} decision",
                    category=mcq.category,
                    status="confirmed",
                    quote=f"Confirmed in Q&A: {selected}",
                    rationale=f"Explicitly selected by user for: {mcq.question}",
                    vague_terms=[],
                )
            )

        # Update brief section deterministically based on category
        if mcq.category == "timeline":
            updated.brief.timeline = selected
        elif mcq.category == "budget":
            updated.brief.budget = selected
        elif mcq.category == "technical":
            if updated.brief.technical_preferences == "To be confirmed":
                updated.brief.technical_preferences = selected
            elif selected not in updated.brief.technical_preferences:
                updated.brief.technical_preferences = (
                    f"{updated.brief.technical_preferences}; {selected}"
                )
        elif mcq.category in ("stakeholder", "responsibility"):
            if updated.brief.stakeholders_and_responsibilities == "To be confirmed":
                updated.brief.stakeholders_and_responsibilities = selected
            elif selected not in updated.brief.stakeholders_and_responsibilities:
                updated.brief.stakeholders_and_responsibilities = (
                    f"{updated.brief.stakeholders_and_responsibilities}; {selected}"
                )
            for s in updated.stakeholder_review:
                if s.status != "confirmed":
                    s.status = "confirmed"
                    s.owner = selected
                    s.notes = "Confirmed via Adaptive Q&A."
                    break
        elif mcq.category in ("feature", "deliverable"):
            entry = f"{mcq.question.rstrip('?')}: {selected}"
            if entry not in updated.brief.scope:
                updated.brief.scope.append(entry)

    overall, label, dimensions = compute_scores(updated)
    updated.readiness_score = overall
    updated.readiness_label = label
    updated.dimensions = dimensions
    return updated
