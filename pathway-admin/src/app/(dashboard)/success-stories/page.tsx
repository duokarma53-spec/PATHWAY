"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Plus, Trash2, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

interface StoryRow {
  id: string;
  student_name: string;
  university: string;
  country: string;
  course: string;
  quote: string | null;
  display_order: number;
  is_published: boolean;
}

export default function SuccessStoriesPage() {
  const [stories, setStories] = React.useState<StoryRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showModal, setShowModal] = React.useState(false);
  const [studentName, setStudentName] = React.useState("");
  const [university, setUniversity] = React.useState("");
  const [country, setCountry] = React.useState("United Kingdom");
  const [course, setCourse] = React.useState("");
  const [quote, setQuote] = React.useState("");

  const fetchStories = React.useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("success_stories")
      .select("*")
      .order("display_order", { ascending: true });
    if (data) setStories(data as StoryRow[]);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    fetchStories();
  }, [fetchStories]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim() || !university.trim()) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("success_stories")
      .insert([
        {
          student_name: studentName.trim(),
          university: university.trim(),
          country: country.trim() || "United Kingdom",
          course: course.trim() || "Higher Education",
          quote: quote.trim() || null,
          display_order: stories.length + 1,
          is_published: true,
        },
      ])
      .select()
      .single();

    if (error || !data) {
      toast.error(error?.message || "Failed to save story");
      return;
    }
    setStories((prev) => [...prev, data as StoryRow]);
    setStudentName("");
    setUniversity("");
    setCourse("");
    setQuote("");
    setShowModal(false);
    toast.success("Success story published to website");
  };

  const handleTogglePublish = async (story: StoryRow) => {
    const supabase = createClient();
    const next = !story.is_published;
    const { error } = await supabase
      .from("success_stories")
      .update({ is_published: next })
      .eq("id", story.id);
    if (error) {
      toast.error("Failed to update story");
      return;
    }
    setStories((prev) => prev.map((s) => (s.id === story.id ? { ...s, is_published: next } : s)));
    toast.success(next ? "Story published" : "Story moved to draft");
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this success story?")) return;
    const supabase = createClient();
    const { error } = await supabase.from("success_stories").delete().eq("id", id);
    if (error) {
      toast.error(error.message || "Failed to delete success story");
      return;
    }
    setStories((prev) => prev.filter((s) => s.id !== id));
    toast.success("Success story deleted");
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Success Stories</h1>
          <p className="text-muted-foreground">
            Manage student success stories and testimonials synced to the public website.
          </p>
        </div>
        <Button onClick={() => setShowModal(true)} size="sm" className="rounded-[8px]">
          <Plus className="mr-2 h-4 w-4" /> Add Story
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Success Stories</CardTitle>
          <CardDescription>Highlighted alumni stories shown on the public website.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center p-8 text-xs text-muted-foreground">Loading stories from Supabase...</div>
          ) : stories.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground border border-dashed rounded-[4px]">
              No success stories in Supabase yet. Click &ldquo;Add Story&rdquo; to publish one.
            </div>
          ) : (
            <div className="overflow-x-auto -mx-1">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">Order</TableHead>
                    <TableHead>Student Name</TableHead>
                    <TableHead>University</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stories.map((story) => (
                    <TableRow key={story.id}>
                      <TableCell className="font-medium text-muted-foreground">{story.display_order}</TableCell>
                      <TableCell className="font-medium">{story.student_name}</TableCell>
                      <TableCell>{story.university}</TableCell>
                      <TableCell>
                        <Badge variant={story.is_published ? "default" : "secondary"}>
                          {story.is_published ? "Published" : "Draft"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="sm" onClick={() => handleTogglePublish(story)}>
                          {story.is_published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(story.id)}>
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="sm:max-w-[480px]">
          <form onSubmit={handleAdd} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Add Student Success Story</DialogTitle>
              <DialogDescription>Publishes directly to the website Testimonials section via Supabase.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Student Name *</Label>
                <Input required value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="Riya M." />
              </div>
              <div className="space-y-1.5">
                <Label>Country *</Label>
                <Input required value={country} onChange={(e) => setCountry(e.target.value)} placeholder="United Kingdom" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>University *</Label>
                <Input required value={university} onChange={(e) => setUniversity(e.target.value)} placeholder="University of Manchester" />
              </div>
              <div className="space-y-1.5">
                <Label>Course *</Label>
                <Input required value={course} onChange={(e) => setCourse(e.target.value)} placeholder="BSc Computer Science" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Student Quote *</Label>
              <textarea
                required
                rows={3}
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                className="w-full rounded-[4px] border border-input bg-background px-3 py-2 text-sm"
                placeholder="Pathway made the admissions and visa journey effortless..."
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
              <Button type="submit">Save &amp; Publish</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
