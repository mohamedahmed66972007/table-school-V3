import { useState } from "react";
import { useLocation } from "wouter";
import { Plus, FileDown, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import TeacherCard from "@/components/TeacherCard";
import TeacherFormDialog from "@/components/TeacherFormDialog";
import { PDFCustomizationDialog } from "@/components/PDFCustomizationDialog";
import { ScheduleAssistant } from "@/components/ScheduleAssistant";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Subject, Teacher, ScheduleSlot } from "@shared/schema";
import { exportTeacherSchedulePDF, exportAllTeachersPDF } from "@/lib/pdfGenerator";
import type { ScheduleSlotData } from "@/types/schedule";
import type { PDFCustomizationOptions } from "@/types/pdfCustomization";

export default function Teachers() {
  const [showTeacherDialog, setShowTeacherDialog] = useState(false);
  const [pdfDialogOpen, setPdfDialogOpen] = useState(false);
  const [pdfExportType, setPdfExportType] = useState<"single" | "all">("all");
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const { data: teachers = [], isLoading } = useQuery<Teacher[]>({
    queryKey: ["/api/teachers"],
  });

  const { data: allSlots = [] } = useQuery<ScheduleSlot[]>({
    queryKey: ["/api/schedule-slots"],
  });

  const createTeacherMutation = useMutation({
    mutationFn: async (data: { name: string; subject: Subject }) => {
      const response = await apiRequest<Teacher>("/api/teachers", {
        method: "POST",
        body: JSON.stringify(data),
      });
      return response;
    },
    onSuccess: (teacher) => {
      queryClient.invalidateQueries({ queryKey: ["/api/teachers"] });
      toast({
        title: "تم إنشاء المعلم بنجاح",
        description: `تم إضافة ${teacher.name} - ${teacher.subject}`,
      });
      setShowTeacherDialog(false);
      setLocation(`/teacher/${teacher.id}`);
    },
    onError: () => {
      toast({
        title: "خطأ",
        description: "حدث خطأ أثناء إنشاء المعلم",
        variant: "destructive",
      });
    },
  });

  const deleteTeacherMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest(`/api/teachers/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teachers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/schedule-slots"] });
      // Invalidate all class schedules since deleting a teacher affects them
      queryClient.invalidateQueries({
        predicate: (query) =>
          Array.isArray(query.queryKey) &&
          query.queryKey[0] === "/api/class-schedules",
      });
      toast({
        title: "تم الحذف",
        description: "تم حذف المعلم بنجاح",
      });
    },
    onError: () => {
      toast({
        title: "خطأ",
        description: "حدث خطأ أثناء حذف المعلم",
        variant: "destructive",
      });
    },
  });

  const handleCreateTeacher = (name: string, subject: Subject) => {
    createTeacherMutation.mutate({ name, subject });
  };

  const handleEditTeacher = (id: string) => {
    setLocation(`/teacher/${id}`);
  };

  const handleDeleteTeacher = (id: string) => {
    if (confirm("هل أنت متأكد من حذف هذا المعلم؟ سيتم حذف جميع حصصه أيضاً.")) {
      deleteTeacherMutation.mutate(id);
    }
  };

  const openPDFDialog = (teacherId: string) => {
    setSelectedTeacherId(teacherId);
    setPdfExportType("single");
    setPdfDialogOpen(true);
  };

  const openAllPDFDialog = () => {
    if (teachers.length === 0) {
      toast({
        title: "تنبيه",
        description: "لا يوجد معلمون لتصديرهم",
      });
      return;
    }
    setSelectedTeacherId(null);
    setPdfExportType("all");
    setPdfDialogOpen(true);
  };

  const handlePDFExport = async (options: PDFCustomizationOptions) => {
    try {
      if (pdfExportType === "single" && selectedTeacherId) {
        const teacher = teachers.find((t) => t.id === selectedTeacherId);
        if (!teacher) return;

        const teacherSlots: ScheduleSlotData[] = allSlots
          .filter((slot) => slot.teacherId === selectedTeacherId)
          .map((slot) => ({
            day: slot.day,
            period: slot.period,
            grade: slot.grade,
            section: slot.section,
          }));

        await exportTeacherSchedulePDF(teacher, teacherSlots, options);
        toast({
          title: "تم التصدير",
          description: `تم تصدير جدول ${teacher.name} بنجاح`,
        });
      } else {
        await exportAllTeachersPDF(teachers, allSlots, options);
        toast({
          title: "تم التصدير",
          description: `تم تصدير جداول ${teachers.length} معلم بنجاح`,
        });
      }
    } catch (error) {
      toast({
        title: "خطأ",
        description: "حدث خطأ أثناء تصدير PDF",
        variant: "destructive",
      });
    }
  };

  const getTeacherSlotCount = (teacherId: string) => {
    return allSlots.filter((slot) => slot.teacherId === teacherId).length;
  };

  // Helper to calculate academic year
  const getAcademicYear = (): string => {
    const currentMonth = new Date().getMonth(); // 0-11
    const currentYear = new Date().getFullYear();
    let startYear, endYear;

    if (currentMonth >= 7) { // If current month is July or later
      startYear = currentYear;
      endYear = currentYear + 1;
    } else { // If current month is before July
      startYear = currentYear - 1;
      endYear = currentYear;
    }
    return `${startYear}-${endYear}`;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">جاري التحميل...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h1 className="text-3xl font-bold font-heading">المعلمون</h1>
              <p className="text-muted-foreground font-body mt-1">
                إدارة جداول المعلمين وتصديرها ({teachers.length} معلم)
              </p>
              <p className="text-muted-foreground font-body mt-1">
                العام الدراسي: {getAcademicYear()}
              </p>
            </div>
            <div className="flex gap-3">
              <Button
                onClick={() => setShowTeacherDialog(true)}
                className="gap-2"
                data-testid="button-create-teacher"
              >
                <Plus className="h-4 w-4" />
                إنشاء جدول جديد
              </Button>
              <Button
                variant="outline"
                onClick={openAllPDFDialog}
                className="gap-2"
                data-testid="button-export-all"
              >
                <FileDown className="h-4 w-4" />
                تصدير جميع الجداول PDF
              </Button>
            </div>
          </div>

          {teachers.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-muted-foreground font-body mb-4">
                لا يوجد معلمون حالياً
              </p>
              <Button onClick={() => setShowTeacherDialog(true)}>
                <Plus className="h-4 w-4 ml-2" />
                إضافة معلم جديد
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {teachers.map((teacher) => (
                <TeacherCard
                  key={teacher.id}
                  id={teacher.id}
                  name={teacher.name}
                  subject={teacher.subject as any}
                  completedSlots={getTeacherSlotCount(teacher.id)}
                  totalSlots={35}
                  onEdit={handleEditTeacher}
                  onDelete={handleDeleteTeacher}
                  onExportPDF={openPDFDialog}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <TeacherFormDialog
        open={showTeacherDialog}
        onClose={() => setShowTeacherDialog(false)}
        onSave={handleCreateTeacher}
      />

      <PDFCustomizationDialog
        open={pdfDialogOpen}
        onOpenChange={setPdfDialogOpen}
        onExport={handlePDFExport}
        title={
          pdfExportType === "single" && selectedTeacherId
            ? `تصدير جدول ${teachers.find((t) => t.id === selectedTeacherId)?.name}`
            : "تصدير جداول جميع المعلمين"
        }
      />

      {/* Schedule Assistant anchored to the bottom left */}
      <div className="fixed bottom-4 left-4 z-50">
        <ScheduleAssistant allSlots={allSlots} />
      </div>
    </div>
  );
}