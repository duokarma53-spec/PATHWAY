"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Save } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"
import {
  PwButton,
  PwErrorState,
  PwInput,
  PwSelect,
  PwTextarea,
  pwToast,
} from "@/components/design-system"

interface BlogCategory {
  id: string
  name: string
}

export function NewInsightPostClient() {
  const router = useRouter()
  const [categories, setCategories] = React.useState<BlogCategory[]>([])
  const [schemaUnavailable, setSchemaUnavailable] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)

  const [title, setTitle] = React.useState("")
  const [author, setAuthor] = React.useState("Pathway Team")
  const [categoryId, setCategoryId] = React.useState("")
  const [excerpt, setExcerpt] = React.useState("")
  const [content, setContent] = React.useState("")
  const [isPublished, setIsPublished] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [saving, setSaving] = React.useState(false)

  const loadCategories = React.useCallback(async () => {
    setLoadError(null)
    setSchemaUnavailable(false)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("blog_categories")
        .select("id, name")
        .order("name", { ascending: true })

      if (error) {
        if (error.code === "PGRST205" || /could not find the table/i.test(error.message || "")) {
          setSchemaUnavailable(true)
          return
        }
        setLoadError(toFriendlyErrorMessage(error, "Unable to load blog categories."))
        return
      }
      if (data) setCategories(data)
    } catch (err) {
      setLoadError(toFriendlyErrorMessage(err, "Unable to load blog categories."))
    }
  }, [])

  React.useEffect(() => {
    loadCategories()
  }, [loadCategories])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!title.trim()) nextErrors.title = "Article title is required."
    if (!content.trim()) nextErrors.content = "Article content is required."
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setErrors({})
    setSaving(true)
    const slug = `${title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")}-${Date.now().toString().slice(-4)}`

    try {
      const supabase = createClient()
      const { error } = await supabase.from("blog_posts").insert([
        {
          title: title.trim(),
          slug,
          author: author.trim() || "Pathway Team",
          category_id: categoryId || null,
          excerpt: excerpt.trim() || null,
          content: content.trim(),
          is_published: isPublished,
          published_at: isPublished ? new Date().toISOString() : null,
        },
      ])

      if (error) {
        if (error.code === "PGRST205" || /could not find the table/i.test(error.message || "")) {
          setSchemaUnavailable(true)
          pwToast.error("Blog posts storage is not enabled in this database yet.")
          return
        }
        pwToast.error("Could not save article", error.message)
        return
      }

      pwToast.success(isPublished ? "Article published" : "Article saved as draft")
      router.push("/insights")
      router.refresh()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto pb-16">
      <div className="flex items-center gap-3">
        <PwButton variant="secondary" size="sm" asChild>
          <Link href="/insights">
            <ArrowLeft className="h-4 w-4" /> Insights
          </Link>
        </PwButton>
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-[var(--pw-ink)]">
            Write Blog Post
          </h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
            Draft or publish editorial insights for students.
          </p>
        </div>
      </div>

      {schemaUnavailable ? (
        <PwErrorState
          title="Blog module is not initialized in the database"
          message="The blog posts table is not enabled in the current database schema. Use Education Updates for live public announcements, or enable the blog schema first."
          onRetry={loadCategories}
        />
      ) : loadError ? (
        <PwErrorState
          title="Unable to prepare article editor"
          message={loadError}
          onRetry={loadCategories}
        />
      ) : (
        <form
          noValidate
          onSubmit={handleSubmit}
          className="pw-liquid-card-opaque pw-liquid-no-lift p-6"
        >
          <span className="pw-liquid-sheen" aria-hidden="true" />
          <div className="relative z-[3] space-y-5">
          <PwInput
            label="Title *"
            placeholder="e.g. UK Graduate Route Visa Checklist for 2027 Intakes"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value)
              setErrors((prev) => {
                const next = { ...prev }
                delete next.title
                return next
              })
            }}
            error={errors.title}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwInput
              label="Author"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Pathway Team"
            />

            <PwSelect
              label="Category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Uncategorized</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </PwSelect>
          </div>

          <PwTextarea
            label="Short excerpt"
            rows={2}
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            placeholder="One or two sentences summarizing this guide..."
          />

          <PwTextarea
            label="Article content *"
            rows={8}
            value={content}
            onChange={(e) => {
              setContent(e.target.value)
              setErrors((prev) => {
                const next = { ...prev }
                delete next.content
                return next
              })
            }}
            placeholder="Write the full article..."
            error={errors.content}
          />

          <label className="flex items-center gap-2 text-[14px] text-[var(--pw-ink)] cursor-pointer">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4 rounded-[4px] border border-[var(--pw-border)]"
            />
            Publish immediately
          </label>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--pw-border)]">
            <PwButton type="button" variant="secondary" asChild>
              <Link href="/insights">Cancel</Link>
            </PwButton>
            <PwButton type="submit" variant="primary" loading={saving}>
              <Save className="h-4 w-4" />
              {isPublished ? "Publish Post" : "Save Draft"}
            </PwButton>
          </div>
          </div>
        </form>
      )}
    </div>
  )
}
