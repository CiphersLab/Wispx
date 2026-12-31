"""Built-in routine templates ("system routines") that ship with Wispx.

A template is a curated task instruction the screen agent can plan on the
current screen; it is not a recorded macro. Users can run one as-is (filling
in its fields) or copy it into their own routines and edit it. Every run still
goes through the planner and the safety gate, and actions like posting or
sending stop for confirmation.
"""

from __future__ import annotations

import copy
from typing import Any

TEMPLATES: list[dict[str, Any]] = [
    {
        "id": "x-post",
        "title": "Post on X (Twitter)",
        "category": "Social media",
        "description": "Write a text post on X and pause at the Post button for your approval.",
        "vars": [{"key": "message", "label": "Post text", "placeholder": "What do you want to say?"}],
        "task": (
            "Open x.com in the browser and start a new post. Write exactly: {message}. "
            "Read the text back to check it is right, then stop at the Post button and wait for confirmation "
            "before posting. Do not change account settings or post anything else."
        ),
    },
    {
        "id": "linkedin-post",
        "title": "Post on LinkedIn",
        "category": "Social media",
        "description": "Create a LinkedIn feed post; stops before Post for your confirmation.",
        "vars": [{"key": "message", "label": "Post text", "placeholder": "Your update"}],
        "task": (
            "Open linkedin.com and start a new post on the feed. Write exactly: {message}. "
            "Review the text, then stop at the Post button and wait for confirmation before posting. "
            "Do not message anyone or change profile settings."
        ),
    },
    {
        "id": "facebook-post",
        "title": "Post on Facebook",
        "category": "Social media",
        "description": "Write a post on the Facebook home feed; waits for confirmation before posting.",
        "vars": [{"key": "message", "label": "Post text", "placeholder": "What's on your mind?"}],
        "task": (
            "Open facebook.com, create a post on the home feed and write exactly: {message}. "
            "Review it, then stop at the Post button and wait for confirmation before posting. "
            "Do not comment on other posts or change settings."
        ),
    },
    {
        "id": "instagram-photo",
        "title": "Post a photo on Instagram",
        "category": "Social media",
        "description": "Share a photo file with a caption; stops before Share for your confirmation.",
        "vars": [
            {"key": "image_path", "label": "Photo path", "placeholder": "C:\\Users\\me\\Pictures\\photo.jpg"},
            {"key": "caption", "label": "Caption", "placeholder": "Write a caption"},
        ],
        "task": (
            "Open instagram.com and start a new post, choosing the photo file at {image_path}. "
            "Write the caption: {caption}. Continue to the final screen, review it, then stop at the Share "
            "button and wait for confirmation before sharing."
        ),
    },
    {
        "id": "draft-email",
        "title": "Draft an email",
        "category": "Mail",
        "description": "Fill in a new email; does not send it without your confirmation.",
        "vars": [
            {"key": "to", "label": "To", "placeholder": "person@example.com"},
            {"key": "subject", "label": "Subject", "placeholder": "Subject line"},
            {"key": "body", "label": "Body", "placeholder": "Email text"},
        ],
        "task": (
            "Open the user's email in the browser. Start a new message, fill in To: {to}, "
            "Subject: {subject}, and body: {body}. Review the message, then stop and wait for confirmation "
            "before sending anything."
        ),
    },
    {
        "id": "summarize-unread-mail",
        "title": "Summarize unread mail",
        "category": "Mail",
        "description": "Open the inbox and summarize the unread messages without changing them.",
        "vars": [],
        "task": (
            "Open the user's email in the browser, look at the unread messages in the inbox, and list the "
            "sender and subject of each with a one-line summary. Do not open attachments, click links, "
            "reply, delete or archive anything."
        ),
    },
    {
        "id": "site-search",
        "title": "Search a website",
        "category": "Browser",
        "description": "Open a site and search it for your query.",
        "vars": [
            {"key": "site", "label": "Website", "placeholder": "amazon.com"},
            {"key": "query", "label": "Search for", "placeholder": "wireless headphones"},
        ],
        "task": "Open {site} in the browser, search for {query}, and leave the results page open for the user. Do not buy or submit anything.",
    },
    {
        "id": "new-document",
        "title": "Create a document with text",
        "category": "Office",
        "description": "Open a new document in the user's editor and type the text, without saving over anything.",
        "vars": [{"key": "text", "label": "Document text", "placeholder": "Write your text here"}],
        "task": (
            "Open a new blank document in the user's word processor. Type exactly: {text}. "
            "Leave the document open for the user to review; do not overwrite existing files."
        ),
    },
    {
        "id": "open-downloads",
        "title": "Open Downloads folder",
        "category": "Files",
        "description": "Open the Downloads folder in File Explorer / Finder.",
        "vars": [],
        "task": "Open the user's Downloads folder in the file manager and leave it open. Do not delete, move or open any files.",
    },
]


def template_list() -> list[dict[str, Any]]:
    return copy.deepcopy(TEMPLATES)


def find_template(template_id: str) -> dict[str, Any] | None:
    for item in TEMPLATES:
        if item.get("id") == template_id:
            return copy.deepcopy(item)
    return None


def render_template(template: dict[str, Any], values: dict[str, str] | None = None) -> str:
    """Fill {key} placeholders with the given values (missing ones stay visible)."""
    text = str(template.get("task") or "")
    vals = values or {}
    for var in template.get("vars") or []:
        key = str(var.get("key") or "")
        if key:
            text = text.replace("{" + key + "}", str(vals.get(key, "")).strip() or "{" + key + "}")
    return text
