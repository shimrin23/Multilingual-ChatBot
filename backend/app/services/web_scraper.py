from urllib.parse import urlparse
import httpx
from bs4 import BeautifulSoup

NOISE_TAGS = ("script", "style", "noscript", "nav", "footer", "header", "aside", "svg")


async def fetch_webpage_text(url: str) -> tuple[str, str]:
    """Fetch a web page and extract its title and cleaned readable text."""
    headers = {
        "User-Agent": "MultilingualDocChatbot/0.1 (http://localhost; mailto:dev@example.com)",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.5",
        "Accept-Language": "en-US,en;q=0.9,si;q=0.8,ta;q=0.8",
    }
    async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
        response = await client.get(url, headers=headers)
        if response.status_code in (401, 403):
            raise ValueError(
                f"The target website blocked automated fetching (HTTP {response.status_code}). "
                "Try another URL or save the page as a PDF/TXT and upload it instead."
            )
        response.raise_for_status()

    content_type = response.headers.get("content-type", "").lower()
    if "html" not in content_type and "text/plain" not in content_type:
        raise ValueError(f"Unsupported content type '{content_type}'. Expected an HTML or text page.")

    if "text/plain" in content_type:
        text = " ".join(response.text.split())
        title = urlparse(url).netloc or url
        return title, text

    soup = BeautifulSoup(response.text, "html.parser")
    raw_title = soup.title.string.strip() if soup.title and soup.title.string else ""
    title = raw_title or urlparse(url).netloc or url

    for tag in soup(NOISE_TAGS):
        tag.decompose()

    text = " ".join(soup.get_text(separator=" ").split())
    if not text:
        raise ValueError("No readable text content found on this web page.")

    return title, text
