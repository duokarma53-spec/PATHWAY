import Link from "next/link"
import { FileText, Plus } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"
import { PwButton, PwEmptyState, PwErrorState, PwStatusBadge } from "@/components/design-system"

export const dynamic = "force-dynamic"

export default async function InsightsPage() {
  const supabase = await createClient()

  const { data: posts, error } = await supabase
    .from("blog_posts")
    .select(
      `
      id,
      title,
      author,
      is_published,
      published_at,
      blog_categories(name)
    `
    )
    .order("created_at", { ascending: false })

  const tableMissing =
    error?.code === "PGRST205" || /could not find the table/i.test(error?.message || "")

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">
            Insights &amp; Blog
          </h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
            Manage editorial articles and study guides.
          </p>
        </div>
        <PwButton variant="primary" size="sm" asChild>
          <Link href="/insights/new">
            <Plus className="h-4 w-4" /> Write Post
          </Link>
        </PwButton>
      </div>

      {tableMissing ? (
        <PwErrorState
          title="Blog module not yet enabled in database"
          message="The blog posts table is not configured in the current Supabase schema. Use Education Updates for live public announcements, or create the blog schema first."
        />
      ) : error ? (
        <PwErrorState
          title="Unable to load blog posts"
          message={toFriendlyErrorMessage(error, "Unable to load blog posts right now.")}
        />
      ) : !posts || posts.length === 0 ? (
        <PwEmptyState
          icon={FileText}
          title="No blog posts yet"
          description="Create your first study guide or insight article."
        />
      ) : (
        <div className="pw-liquid-card-opaque pw-liquid-no-lift overflow-hidden">
          <span className="pw-liquid-sheen" aria-hidden="true" />
          <div className="relative z-[3]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[14px]">
              <thead>
                <tr className="border-b border-[rgba(246,215,176,0.14)] bg-[rgba(20,13,10,0.52)] text-[12px] font-semibold text-[#C9B5A6]">
                  <th className="py-3 px-5">Title</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Author</th>
                  <th className="py-3 px-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(246,215,176,0.1)]">
                {posts.map((post) => {
                  const categoryObj = Array.isArray(post.blog_categories)
                    ? post.blog_categories[0]
                    : post.blog_categories
                  const categoryName =
                    (categoryObj as { name?: string } | null | undefined)?.name || "Uncategorized"
                  return (
                    <tr
                      key={post.id}
                      className="hover:bg-[rgba(246,215,176,0.06)] transition-colors"
                    >
                      <td className="py-3.5 px-5 font-semibold text-[var(--pw-ink)]">
                        {post.title}
                      </td>
                      <td className="py-3.5 px-3 text-[13px] text-[var(--pw-ink-secondary)]">
                        {categoryName}
                      </td>
                      <td className="py-3.5 px-3 text-[13px] text-[var(--pw-ink)]">
                        {post.author || "Pathway Team"}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <PwStatusBadge
                          status={post.is_published ? "Approved" : "Pending"}
                          tone={post.is_published ? "success" : "warning"}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          </div>
        </div>
      )}
    </div>
  )
}
