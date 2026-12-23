export interface Lead {
  id: string;
  leadCode: string;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  phone: string;
  avatar?: string;
  preferredDestination: string;
  course: string;
  intake: string;
  qualification: string;
  leadSource: "Website" | "WhatsApp" | "Phone" | "Walk-in" | "Referral" | "Instagram" | "Other";
  assignedCounsellor: string;
  counsellorAvatar?: string;
  status:
    | "New"
    | "Contacted"
    | "Counselling Scheduled"
    | "Counselling Completed"
    | "Interested"
    | "Application Started"
    | "Converted to Student"
    | "Not Interested"
    | "Lost";
  priority: "Low" | "Medium" | "High" | "Urgent";
  createdDate: string;
  lastContacted: string;
  nextFollowUp: string;
  notesCount: number;
  message?: string;
  budget?: string;
  dob?: string;
  city?: string;
  country?: string;
  institution?: string;
  gpaOrScore?: string;
  englishTest?: string;
  englishScore?: string;
  studyLevel?: string;
  timeline?: {
    id: string;
    stage: string;
    title: string;
    description: string;
    timestamp: string;
    actor: string;
    completed: boolean;
  }[];
  notes?: {
    id: string;
    author: string;
    role: string;
    content: string;
    timestamp: string;
    isPinned?: boolean;
  }[];
}

export interface Student {
  id: string;
  studentCode: string;
  name: string;
  avatar?: string;
  email: string;
  phone: string;
  dob: string;
  passportNumber: string;
  city: string;
  country: string;
  highestQualification: string;
  institution: string;
  gpaOrPercentage: string;
  englishTest: string;
  englishScore: string;
  destination: string;
  course: string;
  intake: string;
  counsellor: string;
  status:
    | "Prospect"
    | "Counselling"
    | "Application"
    | "Offer Received"
    | "Deposit Paid"
    | "Visa Processing"
    | "Visa Approved"
    | "Enrolled"
    | "Completed"
    | "Lost";
  visaStatus: "Not Applied" | "Documents Preparing" | "Lodged" | "Biometrics Done" | "Approved" | "Refused";
  enrollmentStatus: "Pending" | "Confirmed" | "Deferred" | "Enrolled";
  documentProgress: number;
  totalPaid: number;
  balanceDue: number;
  createdAt: string;
  applicationsCount: number;
}

export interface Application {
  id: string;
  applicationCode: string;
  studentId: string;
  studentName: string;
  studentAvatar?: string;
  university: string;
  universityLogo?: string;
  country: string;
  course: string;
  intake: string;
  counsellor: string;
  applicationDate: string;
  deadline: string;
  status:
    | "Shortlisted"
    | "Documents Pending"
    | "Ready to Apply"
    | "Application Submitted"
    | "Under Review"
    | "Conditional Offer"
    | "Unconditional Offer"
    | "Rejected"
    | "Deposit Pending"
    | "Deposit Paid"
    | "Visa Processing"
    | "Completed";
  offerStatus: "Pending" | "Conditional" | "Unconditional" | "Declined";
  depositStatus: "Not Required" | "Pending" | "Paid";
  visaStatus: "Not Started" | "In Process" | "Granted" | "Refused";
  fees: string;
}

export interface University {
  id: string;
  name: string;
  country: string;
  city: string;
  logo: string;
  ranking: number;
  popularCourses: string[];
  tuitionRange: string;
  intakes: string[];
  deadline: string;
  entryRequirements: string;
  englishRequirements: string;
  scholarships: string;
  website: string;
  type: "Public Research" | "Private" | "Russell Group" | "Ivy League / Tier 1" | "Go8 Australia";
}

export interface Destination {
  id: string;
  name: string;
  code: string;
  flag: string;
  universitiesCount: number;
  popularCourses: string[];
  visaInfo: string;
  intakeDates: string;
  requirements: string;
  estimatedTuition: string;
  livingCosts: string;
  scholarships: string;
  importantDeadlines: string;
}

export type DocumentCategoryDb =
  | "passport"
  | "academic_transcripts"
  | "english_test"
  | "financial_documents"
  | "sop_lor"
  | "visa_forms"
  | "other";

export type DocumentStatusDb =
  | "requested"
  | "under_review"
  | "approved"
  | "rejected"
  | "expired";

export interface StudentDocument {
  id: string;
  studentId: string;
  studentName: string;
  documentType: string;
  category:
    | "Passport"
    | "Academic transcripts"
    | "English test"
    | "Financial documents"
    | "SOP"
    | "Visa documents"
    | "Other";
  categoryDb: DocumentCategoryDb;
  fileName: string;
  fileSizeKb: number;
  fileSize: string;
  mimeType: string;
  storageMode: "local_vault" | "requested";
  vaultId: string | null;
  vaultLabel: string | null;
  localRelativePath: string | null;
  fileHashSha256: string | null;
  pendingLocalDelete: boolean;
  uploadDate: string;
  expiryDate?: string;
  status: "Requested" | "Under Review" | "Approved" | "Rejected" | "Expired";
  statusDb: DocumentStatusDb;
  verified: boolean;
  notes?: string;
  rejectionReason?: string;
}

export interface CRMTask {
  id: string;
  title: string;
  description: string;
  assignedStaff: string;
  entityType: "Lead" | "Student" | "Application";
  entityId: string;
  entityName: string;
  dueDate: string;
  dueTime: string;
  priority: "Low" | "Medium" | "High" | "Urgent";
  status: "Pending" | "In Progress" | "Completed" | "Overdue";
  category:
    | "Call follow-up"
    | "WhatsApp follow-up"
    | "Email follow-up"
    | "Document reminder"
    | "Application reminder"
    | "Visa reminder"
    | "Custom task"
    | "Follow-up Call"
    | "Document Request"
    | "Application Submission"
    | "Interview Prep"
    | "Visa Filing"
    | "Fee Reminder";
  notes?: string;
}

export interface Appointment {
  id: string;
  studentId: string;
  studentName: string;
  counsellor: string;
  type:
    | "Initial counselling"
    | "Follow-up"
    | "University counselling"
    | "Visa counselling"
    | "Document review"
    | "Parent meeting"
    | "Initial Counselling"
    | "University Shortlisting"
    | "SOP Review"
    | "Visa Interview Prep"
    | "Parent Consultation";
  date: string;
  time: string;
  duration: string;
  mode: "Office In-Person" | "Zoom Video" | "Phone Call";
  status: "Scheduled" | "Completed" | "Cancelled" | "No-Show";
  notes: string;
}

export interface PaymentRecord {
  id: string;
  invoiceRef: string;
  studentId: string;
  studentName: string;
  service: string;
  amount: number;
  amountPaid: number;
  remaining: number;
  paymentDate: string;
  method: "Bank Transfer" | "UPI / Card" | "Cheque" | "Online Portal";
  status: "Paid" | "Partial" | "Pending" | "Overdue";
}

export interface StaffMember {
  id: string;
  name: string;
  avatar: string;
  email: string;
  phone: string;
  role: "Super Admin" | "Admin" | "Counsellor" | "Staff" | "Content Manager" | "Reception / Sales";
  department: string;
  status: "Active" | "On Leave" | "Inactive";
  assignedLeads: number;
  assignedStudents: number;
  pendingFollowups: number;
  applications: number;
  completedTasks: number;
}

export interface ActivityLog {
  id: string;
  actor: string;
  actorRole: string;
  action: string;
  entity: string;
  entityCode: string;
  timestamp: string;
  type: "lead" | "student" | "application" | "document" | "payment";
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: "lead" | "deadline" | "payment" | "document" | "task";
  link: string;
}

export const COMM_TEMPLATES = [
  {
    id: "tpl-1",
    name: "Welcome Message (First Inquiry)",
    subject: "Welcome to Pathway Education Consultancy",
    channel: "WhatsApp & Email",
    body: `Hello {{name}},

Thank you for reaching out to Pathway Education Consultancy regarding your plans to study in {{destination}} for {{intake}}.

I have reviewed your profile for {{course}} and would love to schedule a complimentary 1-on-1 counseling session with our senior counselor.

When would be a convenient time for a quick 15-minute discovery call today or tomorrow?

Warm regards,
{{counsellor}}
Pathway Education Consultancy`,
  },
  {
    id: "tpl-2",
    name: "Document Checklist Reminder",
    subject: "Required Documents for your University Application",
    channel: "Email",
    body: `Dear {{name}},

To proceed with your application for {{university}}, please share the following pending documents with your Pathway counsellor:
- Passport front & back bio pages
- Official degree transcripts
- Updated CV and draft Statement of Purpose (SOP)
- IELTS / TOEFL / PTE score card

Let us know if you need assistance with document formats.

Best regards,
Admissions Team | Pathway`,
  },
  {
    id: "tpl-3",
    name: "Offer Letter Congratulations",
    subject: "Congratulations! University Offer Received",
    channel: "WhatsApp & Email",
    body: `Dear {{name}},

Fantastic news! We have received an Offer Letter from {{university}} for your course {{course}} ({{intake}}).

Please review the conditional requirements and reply so we can initiate your deposit and visa preparation.

Congratulations once again!
Pathway Consultancy`,
  },
  {
    id: "tpl-4",
    name: "Visa Preparation Notice",
    subject: "Commencing Your Student Visa Filing Process",
    channel: "Email",
    body: `Hello {{name}},

With your university offer confirmed, our visa compliance department is now ready to lodge your {{destination}} student visa.

Please verify that your financial sponsorship documents and medical examination reports are current.

Warm regards,
Visa Services | Pathway`,
  },
];
