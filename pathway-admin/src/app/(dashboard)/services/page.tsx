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

interface ServiceRow {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  order_num: number;
  is_published: boolean;
  created_at: string;
  updated_at?: string;
}

export default function ServicesPage() {
  const [services, setServices] = React.useState<ServiceRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showModal, setShowModal] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");

  const fetchServices = React.useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("services")
      .select("*")
      .order("order_num", { ascending: true });
    if (data) setServices(data as ServiceRow[]);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString().slice(-4)}`;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("services")
      .insert([
        {
          title: title.trim(),
          slug,
          description: description.trim() || null,
          order_num: services.length + 1,
          is_published: true,
        },
      ])
      .select()
      .single();

    if (error || !data) {
      toast.error(error?.message || "Failed to save service");
      return;
    }
    setServices((prev) => [...prev, data as ServiceRow]);
    setTitle("");
    setDescription("");
    setShowModal(false);
    toast.success("Service published to website");
  };

  const handleTogglePublish = async (svc: ServiceRow) => {
    const supabase = createClient();
    const next = !svc.is_published;
    const { error } = await supabase
      .from("services")
      .update({ is_published: next, updated_at: new Date().toISOString() })
      .eq("id", svc.id);
    if (error) {
      toast.error("Failed to update service");
      return;
    }
    setServices((prev) => prev.map((s) => (s.id === svc.id ? { ...s, is_published: next } : s)));
    toast.success(next ? "Service published" : "Service moved to draft");
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this service?")) return;
    const supabase = createClient();
    const { error } = await supabase.from("services").delete().eq("id", id);
    if (error) {
      toast.error(error.message || "Failed to delete service");
      return;
    }
    setServices((prev) => prev.filter((s) => s.id !== id));
    toast.success("Service deleted");
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Services</h1>
          <p className="text-muted-foreground">
            Manage the consultancy services synced directly to the public website.
          </p>
        </div>
        <Button onClick={() => setShowModal(true)} size="sm" className="rounded-[8px]">
          <Plus className="mr-2 h-4 w-4" /> Add Service
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Services</CardTitle>
          <CardDescription>Services appear on the public website in display order.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center p-8 text-xs text-muted-foreground">Loading services from Supabase...</div>
          ) : services.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground border border-dashed rounded-[4px]">
              No services in Supabase yet. Click &ldquo;Add Service&rdquo; to publish one.
            </div>
          ) : (
            <div className="overflow-x-auto -mx-1">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">Order</TableHead>
                    <TableHead>Service Title</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Updated</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {services.map((service) => (
                    <TableRow key={service.id}>
                      <TableCell className="font-medium text-muted-foreground">{service.order_num}</TableCell>
                      <TableCell className="font-medium">{service.title}</TableCell>
                      <TableCell>
                        <Badge variant={service.is_published ? "default" : "secondary"}>
                          {service.is_published ? "Published" : "Draft"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {new Date(service.updated_at || service.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="sm" onClick={() => handleTogglePublish(service)}>
                          {service.is_published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(service.id)}>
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
        <DialogContent className="sm:max-w-[460px]">
          <form onSubmit={handleAdd} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Add Service to Website</DialogTitle>
              <DialogDescription>Publishes directly to the Services section via Supabase.</DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label>Service Title *</Label>
              <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Visa Assistance" />
            </div>
            <div className="space-y-1.5">
              <Label>Description *</Label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-[4px] border border-input bg-background px-3 py-2 text-sm"
                placeholder="Describe this service for prospective students..."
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
