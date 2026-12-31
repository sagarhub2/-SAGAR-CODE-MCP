import { createMcpHandler } from "mcp-handler";
import { z } from "zod";

const API = "https://api.github.com";
const headers = () => ({
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  ...(process.env.GITHUB_TOKEN
    ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
    : {}),
});

async function github(path: string, init: RequestInit = {}) {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { ...headers(), ...(init.headers || {}) },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`GitHub API ${response.status}: ${body.message || response.statusText}`);
  }
  return body;
}

const handler = createMcpHandler((server) => {
  server.tool(
    "github_list_repositories",
    "List public repositories for a GitHub username.",
    { username: z.string().min(1) },
    async ({ username }) => {
      const repos = await github(`/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`);
      return { content: [{ type: "text", text: JSON.stringify(repos.map((r: any) => ({ name: r.full_name, description: r.description, url: r.html_url, private: r.private })), null, 2) }] };
    }
  );

  server.tool(
    "github_read_file",
    "Read a text file from a public or token-accessible GitHub repository.",
    { owner: z.string(), repo: z.string(), path: z.string(), ref: z.string().optional() },
    async ({ owner, repo, path, ref }) => {
      const suffix = ref ? `?ref=${encodeURIComponent(ref)}` : "";
      const file = await github(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${path.split("/").map(encodeURIComponent).join("/")}${suffix}`);
      if (Array.isArray(file) || file.type !== "file") throw new Error("The path is not a single file.");
      const content = file.encoding === "base64" ? Buffer.from(file.content.replace(/\n/g, ""), "base64").toString("utf8") : file.content;
      return { content: [{ type: "text", text: content }] };
    }
  );

  server.tool(
    "github_search_repositories",
    "Search GitHub repositories.",
    { query: z.string().min(1) },
    async ({ query }) => {
      const result = await github(`/search/repositories?q=${encodeURIComponent(query)}&per_page=20`);
      return { content: [{ type: "text", text: JSON.stringify(result.items.map((r: any) => ({ name: r.full_name, description: r.description, url: r.html_url, stars: r.stargazers_count })), null, 2) }] };
    }
  );

  server.tool(
    "github_create_or_update_file",
    "Create or update a text file in a GitHub repository. Requires GITHUB_TOKEN with Contents read/write permission.",
    { owner: z.string(), repo: z.string(), path: z.string(), content: z.string(), message: z.string(), branch: z.string().optional() },
    async ({ owner, repo, path, content, message, branch }) => {
      if (!process.env.GITHUB_TOKEN) throw new Error("Server administrator must configure GITHUB_TOKEN.");
      let sha: string | undefined;
      try {
        const existing = await github(`/repos/${owner}/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}${branch ? `?ref=${encodeURIComponent(branch)}` : ""}`);
        sha = existing.sha;
      } catch (error) {
        if (!(error instanceof Error) || !error.message.includes("404")) throw error;
      }
      const result = await github(`/repos/${owner}/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, content: Buffer.from(content, "utf8").toString("base64"), ...(sha ? { sha } : {}), ...(branch ? { branch } : {}) }),
      });
      return { content: [{ type: "text", text: JSON.stringify({ url: result.content?.html_url, commit: result.commit?.sha }, null, 2) }] };
    }
  );

  server.tool(
    "github_delete_file",
    "Delete a file from a GitHub repository. Requires GITHUB_TOKEN with Contents read/write permission.",
    { owner: z.string(), repo: z.string(), path: z.string(), message: z.string(), sha: z.string(), branch: z.string().optional() },
    async ({ owner, repo, path, message, sha, branch }) => {
      if (!process.env.GITHUB_TOKEN) throw new Error("Server administrator must configure GITHUB_TOKEN.");
      const result = await github(`/repos/${owner}/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, sha, ...(branch ? { branch } : {}) }),
      });
      return { content: [{ type: "text", text: JSON.stringify({ commit: result.commit?.sha, deleted: true }, null, 2) }] };
    }
  );
}, {
  capabilities: { tools: {} },
});

export { handler as GET, handler as POST };
