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

interface FaqRow {
  id: string;
  question: string;
  answer: string;
  category: string;
  display_order: number;
  is_published: boolean;
}

export default function FAQsPage() {
  const [faqs, setFaqs] = React.useState<FaqRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showModal, setShowModal] = React.useState(false);
  const [question, setQuestion] = React.useState("");
  const [answer, setAnswer] = React.useState("");
  const [category, setCategory] = React.useState("Admissions");

  const fetchFaqs = React.useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("faqs")
      .select("*")
      .order("display_order", { ascending: true });
    if (data) setFaqs(data as FaqRow[]);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    fetchFaqs();
  }, [fetchFaqs]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("faqs")
      .insert([
        {
          question: question.trim(),
          answer: answer.trim(),
          category: category.trim() || "Admissions",
          display_order: faqs.length + 1,
          is_published: true,
        },
      ])
      .select()
      .single();

    if (error || !data) {
      toast.error(error?.message || "Failed to save FAQ");
      return;
    }
    setFaqs((prev) => [...prev, data as FaqRow]);
    setQuestion("");
    setAnswer("");
    setShowModal(false);
    toast.success("FAQ published to website");
  };

  const handleTogglePublish = async (faq: FaqRow) => {
    const supabase = createClient();
    const next = !faq.is_published;
    const { error } = await supabase.from("faqs").update({ is_published: next }).eq("id", faq.id);
    if (error) {
      toast.error("Failed to update FAQ");
      return;
    }
    setFaqs((prev) => prev.map((f) => (f.id === faq.id ? { ...f, is_published: next } : f)));
    toast.success(next ? "FAQ published to website" : "FAQ moved to draft");
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this FAQ?")) return;
    const supabase = createClient();
    const { error } = await supabase.from("faqs").delete().eq("id", id);
    if (error) {
      toast.error(error.message || "Failed to delete FAQ");
      return;
    }
    setFaqs((prev) => prev.filter((f) => f.id !== id));
    toast.success("FAQ deleted");
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">FAQs</h1>
          <p className="text-muted-foreground">
            Manage frequently asked questions synced directly to the public website.
          </p>
        </div>
        <Button onClick={() => setShowModal(true)} size="sm" className="rounded-[8px]">
          <Plus className="mr-2 h-4 w-4" /> Add FAQ
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All FAQs</CardTitle>
          <CardDescription>Published FAQs appear live on the Pathway public website.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center p-8 text-xs text-muted-foreground">Loading FAQs from Supabase...</div>
          ) : faqs.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground border border-dashed rounded-[4px]">
              No FAQs in Supabase yet. Click &ldquo;Add FAQ&rdquo; to publish one.
            </div>
          ) : (
            <div className="overflow-x-auto -mx-1">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead>Question</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {faqs.map((faq) => (
                    <TableRow key={faq.id}>
                      <TableCell className="font-medium text-muted-foreground">{faq.category}</TableCell>
                      <TableCell className="font-medium max-w-[400px] truncate">{faq.question}</TableCell>
                      <TableCell>
                        <Badge variant={faq.is_published ? "default" : "secondary"}>
                          {faq.is_published ? "Published" : "Draft"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="sm" onClick={() => handleTogglePublish(faq)}>
                          {faq.is_published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(faq.id)}>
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
              <DialogTitle>Add FAQ to Website</DialogTitle>
              <DialogDescription>Publishes directly to the FAQ section via Supabase.</DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Admissions" />
            </div>
            <div className="space-y-1.5">
              <Label>Question *</Label>
              <Input required value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. Does Pathway assist with student visas?" />
            </div>
            <div className="space-y-1.5">
              <Label>Answer *</Label>
              <textarea
                required
                rows={3}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                className="w-full rounded-[4px] border border-input bg-background px-3 py-2 text-sm"
                placeholder="Write the clear response shown on the website..."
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
