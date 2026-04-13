import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Camera, 
  ChevronRight, 
  Clock, 
  LayoutDashboard, 
  LogOut, 
  Plus, 
  Settings,
  User,
  X,
  Upload,
  Loader2,
  FileText,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Play,
  Image as ImageIcon,
  ChevronLeft,
  Filter,
  Check,
  Edit3,
  IndianRupee
} from "lucide-react";
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  User as FirebaseUser
} from "firebase/auth";
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  serverTimestamp,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  where,
  Timestamp,
  or
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType } from "@/src/lib/firebase";
import { cn } from "@/src/lib/utils";

// Types
type Role = "client" | "architect";

interface UserData {
  uid: string;
  name: string;
  email: string;
  role: Role;
  photoURL?: string;
}

interface Project {
  id: string;
  name: string;
  clientId: string;
  architectId: string;
  currentStage: string;
  progress: number;
  location?: string;
  startDate?: any;
  estCompletion?: any;
  createdAt: any;
  clientName?: string;
}

interface Update {
  id: string;
  projectId: string;
  mediaUrl: string;
  mediaType: "photo" | "video";
  note: string;
  stage: string;
  createdAt: any;
}

interface Payment {
  id: string;
  amount: number;
  status: "pending" | "paid" | "upcoming";
  linkedStage: string;
  dueDate?: any;
}

interface Approval {
  id: string;
  item: string;
  status: "approved" | "pending" | "rejected";
  comments?: string;
  createdAt: any;
}

interface Document {
  id: string;
  name: string;
  url: string;
  category: "plans" | "elevations" | "approvals";
  createdAt: any;
}

const STAGES = [
  { id: "foundation", label: "Foundation", icon: "base" },
  { id: "structure", label: "Structure", icon: "frame" },
  { id: "brickwork", label: "Brickwork", icon: "brick" },
  { id: "plastering", label: "Plastering", icon: "brush" },
  { id: "finishing", label: "Finishing", icon: "brush" },
  { id: "handover", label: "Handover", icon: "key" }
];

export default function App() {
  const [user, setUser] = useState<UserData | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [updates, setUpdates] = useState<Update[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState<string>("updates");
  const [view, setView] = useState<"list" | "detail">("list");
  const [selectedStage, setSelectedStage] = useState<string | null>(null);
  
  const [showAddModal, setShowAddModal] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Splash Screen Timer
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const userDoc = await getDoc(doc(db, "users", firebaseUser.uid));
          if (userDoc.exists()) {
            setUser(userDoc.data() as UserData);
          } else {
            // Role selection is handled via handleLogin
          }
        } catch (error) {
          console.error("Error fetching user profile:", error);
        }
      } else {
        setUser(null);
      }
      setAuthReady(true);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Projects Listener
  useEffect(() => {
    if (!user) return;

    const isAdmin = user.email === "vishnuranjith12@gmail.com";
    const projectsQuery = isAdmin 
      ? query(collection(db, "projects"), orderBy("createdAt", "desc"))
      : query(
          collection(db, "projects"),
          or(
            where("architectId", "==", user.uid),
            where("ownerId", "==", user.uid),
            where("clientId", "==", user.uid)
          )
        );

    const unsubscribe = onSnapshot(projectsQuery, (snapshot) => {
      const projectsData = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Project));
      setProjects(projectsData);
      
      const isArchitectRole = user.role === 'architect' || user.role === 'owner' || user.email === "vishnuranjith12@gmail.com";
      if ((user.role === 'client' || isArchitectRole) && projectsData.length > 0) {
        if (!activeProject) {
          setActiveProject(projectsData[0]);
          if (user.role === 'client') setView("detail");
        }
      }
    }, (error) => handleFirestoreError(error, OperationType.LIST, "projects"));

    return () => unsubscribe();
  }, [user]);

  // Sub-collections Listener
  useEffect(() => {
    if (!activeProject) return;

    const unsubUpdates = onSnapshot(
      query(collection(db, "projects", activeProject.id, "updates"), orderBy("createdAt", "desc")),
      (s) => setUpdates(s.docs.map(d => ({ id: d.id, ...d.data() } as Update)))
    );

    const unsubPayments = onSnapshot(
      collection(db, "projects", activeProject.id, "payments"),
      (s) => setPayments(s.docs.map(d => ({ id: d.id, ...d.data() } as Payment)))
    );

    const unsubApprovals = onSnapshot(
      collection(db, "projects", activeProject.id, "approvals"),
      (s) => setApprovals(s.docs.map(d => ({ id: d.id, ...d.data() } as Approval)))
    );

    const unsubDocs = onSnapshot(
      collection(db, "projects", activeProject.id, "documents"),
      (s) => setDocuments(s.docs.map(d => ({ id: d.id, ...d.data() } as Document)))
    );

    return () => {
      unsubUpdates();
      unsubPayments();
      unsubApprovals();
      unsubDocs();
    };
  }, [activeProject]);

  const handleLogin = async (selectedRole: Role) => {
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      const firebaseUser = result.user;
      
      const userDoc = await getDoc(doc(db, "users", firebaseUser.uid));
      if (!userDoc.exists()) {
        const newUser: UserData = {
          uid: firebaseUser.uid,
          name: firebaseUser.displayName || "Anonymous",
          email: firebaseUser.email || "",
          role: selectedRole,
          photoURL: firebaseUser.photoURL || undefined
        };
        await setDoc(doc(db, "users", firebaseUser.uid), newUser);
        setUser(newUser);
      }
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const handleLogout = () => signOut(auth);

  const handleAddUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeProject || !user) return;

    const formData = new FormData(e.currentTarget);
    const note = formData.get("note") as string;
    const stage = formData.get("stage") as string;

    setIsUploading(true);
    try {
      const mediaUrl = `https://picsum.photos/seed/${Date.now()}/800/1000`;

      await addDoc(collection(db, "projects", activeProject.id, "updates"), {
        projectId: activeProject.id,
        mediaUrl,
        mediaType: "photo",
        note,
        stage,
        createdAt: serverTimestamp()
      });

      await updateDoc(doc(db, "projects", activeProject.id), {
        currentStage: stage
      });

      setShowAddModal(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `projects/${activeProject.id}/updates`);
    } finally {
      setIsUploading(false);
    }
  };

  // Views
  const renderSplash = () => (
    <motion.div 
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="h-screen w-full flex flex-col items-center justify-center bg-chayam-ink overflow-hidden z-[200]"
    >
      <div className="relative w-64 h-64 flex items-center justify-center">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1.5, ease: "easeOut" }}
          className="z-10 w-48 h-48 rounded-full overflow-hidden flex items-center justify-center bg-white/5"
        >
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
            className="w-full h-full flex items-center justify-center"
          >
            <img 
              src="/logo.png" 
              alt="Chayam Logo" 
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.style.display = 'none';
                const parent = target.parentElement;
                if (parent && !parent.querySelector('.logo-fallback')) {
                  const fallback = document.createElement('div');
                  fallback.className = 'logo-fallback text-4xl font-serif italic text-chayam-earth';
                  fallback.innerText = 'Chayam';
                  parent.appendChild(fallback);
                }
              }}
            />
          </motion.div>
        </motion.div>
        <motion.div
          animate={{ scale: [1, 1.05, 1], opacity: [0.1, 0.2, 0.1] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          className="absolute inset-0 bg-chayam-earth/20 rounded-full blur-3xl"
        />
      </div>
    </motion.div>
  );

  const renderLogin = () => (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="h-screen w-full flex flex-col items-center justify-center bg-chayam-bg px-8 text-center"
    >
      <div className="mb-16">
        <h1 className="text-5xl font-serif mb-4 tracking-tight">Chayam</h1>
        <p className="text-chayam-muted font-serif italic max-w-xs mx-auto">Architecture Studio</p>
      </div>

      <div className="w-full max-w-xs space-y-4">
        <button
          onClick={() => handleLogin("architect")}
          className="w-full bg-chayam-ink text-white py-5 rounded-full font-serif text-lg tracking-wide shadow-lg hover:bg-chayam-earth transition-all duration-500"
        >
          Login as Architect
        </button>
        <button
          onClick={() => handleLogin("client")}
          className="w-full bg-white border border-chayam-ink/10 text-chayam-ink py-5 rounded-full font-serif text-lg tracking-wide shadow-sm hover:bg-chayam-bg transition-all duration-500"
        >
          Login as Client
        </button>
      </div>
    </motion.div>
  );

  const renderArchitectDashboard = () => (
    <div className="space-y-12">
      <header className="space-y-2">
        <h2 className="text-[10px] tracking-[0.3em] uppercase text-chayam-muted font-bold">Architect Dashboard</h2>
        <div className="flex justify-between items-end">
          <h1 className="text-4xl font-serif italic text-chayam-earth">Active Projects</h1>
          <span className="text-5xl font-serif text-chayam-ink/20">{projects.length}</span>
        </div>
      </header>

      <div className="grid gap-6">
        {projects.length === 0 ? (
          <div className="py-20 text-center space-y-4 bg-white rounded-2xl border border-black/5">
            <div className="w-16 h-16 bg-black/5 rounded-full flex items-center justify-center mx-auto mb-4">
              <LayoutDashboard size={24} className="text-chayam-muted" />
            </div>
            <p className="font-serif italic text-chayam-muted">No active projects found.</p>
          </div>
        ) : (
          projects.map(p => (
            <motion.button
              key={p.id}
              whileHover={{ y: -4 }}
              onClick={() => { setActiveProject(p); setView("detail"); }}
              className="w-full text-left bg-white p-8 rounded-2xl border border-black/5 shadow-sm hover:shadow-md transition-all group"
            >
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h3 className="text-xl font-serif mb-1 group-hover:text-chayam-earth transition-colors">{p.name}</h3>
                  <p className="text-xs text-chayam-muted uppercase tracking-widest">{p.clientName || "Private Client"}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-serif italic text-chayam-earth">{p.progress}%</p>
                  <p className="text-[8px] uppercase tracking-widest text-chayam-muted">Complete</p>
                </div>
              </div>
              
              <div className="space-y-3">
                <div className="h-1 w-full bg-black/5 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${p.progress}%` }}
                    className="h-full bg-chayam-earth"
                  />
                </div>
                <div className="flex justify-between items-center text-[10px] uppercase tracking-widest font-bold text-chayam-muted">
                  <span>{p.currentStage}</span>
                  <ChevronRight size={14} />
                </div>
              </div>
            </motion.button>
          ))
        )}
      </div>
    </div>
  );

  const renderProjectDetail = () => {
    if (!activeProject) return (
      <div className="py-20 text-center space-y-4">
        <div className="w-16 h-16 bg-black/5 rounded-full flex items-center justify-center mx-auto mb-6">
          <LayoutDashboard size={24} className="text-chayam-muted" />
        </div>
        <p className="font-serif italic text-chayam-muted">No project details available.</p>
        <button onClick={() => setView("list")} className="text-chayam-earth font-serif italic">Back to Dashboard</button>
      </div>
    );

    return (
      <div className="space-y-12">
        <header className="flex items-center gap-4">
          {user?.role === 'architect' && (
            <button onClick={() => setView("list")} className="p-2 hover:bg-black/5 rounded-full">
              <ChevronLeft size={24} />
            </button>
          )}
          <div>
            <h1 className="text-3xl font-serif italic text-chayam-earth">{activeProject.name}</h1>
            <p className="text-[10px] uppercase tracking-[0.3em] text-chayam-muted font-bold">{activeProject.currentStage}</p>
          </div>
        </header>

        {/* Progress Tracker */}
        <div className="bg-white p-8 rounded-2xl border border-black/5 shadow-sm overflow-x-auto">
          <div className="flex justify-between min-w-[600px] relative">
            <div className="absolute top-5 left-0 right-0 h-0.5 bg-black/5 -z-0" />
            {STAGES.map((s, i) => {
              const isActive = activeProject.currentStage === s.label;
              const isCompleted = projects.find(p => p.id === activeProject.id)?.progress === 100 || i < STAGES.findIndex(st => st.label === activeProject.currentStage);
              
              return (
                <div key={s.id} className="relative z-10 flex flex-col items-center gap-3">
                  <div className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500",
                    isActive ? "bg-chayam-earth text-white shadow-lg shadow-chayam-earth/20 scale-110" : 
                    isCompleted ? "bg-chayam-ink text-white" : "bg-white border border-black/10 text-chayam-muted"
                  )}>
                    {isCompleted ? <Check size={18} /> : <div className="w-1.5 h-1.5 rounded-full bg-current" />}
                  </div>
                  <span className={cn(
                    "text-[8px] uppercase tracking-widest font-bold",
                    isActive ? "text-chayam-earth" : "text-chayam-muted"
                  )}>{s.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Tab Content */}
        <div className="min-h-[400px]">
          {activeTab === "updates" && (
            <div className="space-y-12">
              {updates.length === 0 ? (
                <div className="py-20 text-center space-y-4">
                  <div className="w-16 h-16 bg-black/5 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Camera size={24} className="text-chayam-muted" />
                  </div>
                  <p className="font-serif italic text-chayam-muted">The story of your home begins here.</p>
                </div>
              ) : (
                updates.map((u, i) => (
                  <motion.article 
                    key={u.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="group"
                  >
                    <div className="aspect-[4/5] bg-black/5 overflow-hidden relative">
                      <img src={u.mediaUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      <div className="absolute top-6 left-6">
                        <span className="bg-white/90 backdrop-blur-md px-4 py-1.5 text-[10px] uppercase tracking-widest font-bold rounded-full">{u.stage}</span>
                      </div>
                    </div>
                    <div className="py-8 space-y-4">
                      <p className="text-[10px] text-chayam-muted uppercase tracking-widest font-bold">
                        {u.createdAt?.toDate?.().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) || 'Just now'}
                      </p>
                      <p className="text-xl font-serif italic text-chayam-ink/90 leading-relaxed">{u.note}</p>
                    </div>
                  </motion.article>
                ))
              )}
            </div>
          )}

          {activeTab === "overview" && (
            <div className="space-y-12">
              {/* Project Stats */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white p-6 rounded-xl border border-black/5">
                  <p className="text-[8px] uppercase tracking-widest text-chayam-muted mb-1">Progress</p>
                  <p className="text-2xl font-serif italic text-chayam-earth">{activeProject.progress}%</p>
                </div>
                <div className="bg-white p-6 rounded-xl border border-black/5">
                  <p className="text-[8px] uppercase tracking-widest text-chayam-muted mb-1">Stage</p>
                  <p className="text-sm font-medium truncate">{activeProject.currentStage}</p>
                </div>
              </div>

              {/* Sub-sections */}
              <section className="space-y-6">
                <h3 className="text-[10px] uppercase tracking-[0.3em] font-bold text-chayam-muted border-b border-black/5 pb-4">Project Management</h3>
                <div className="grid gap-4">
                  <button onClick={() => setActiveTab("documents")} className="flex items-center justify-between p-6 bg-white border border-black/5 rounded-xl hover:bg-black/[0.02] transition-colors">
                    <div className="flex items-center gap-4">
                      <FileText size={20} className="text-chayam-earth" />
                      <span className="text-sm font-medium">Documents</span>
                    </div>
                    <span className="text-xs text-chayam-muted">{documents.length} Files</span>
                  </button>
                  <button onClick={() => setActiveTab("payments")} className="flex items-center justify-between p-6 bg-white border border-black/5 rounded-xl hover:bg-black/[0.02] transition-colors">
                    <div className="flex items-center gap-4">
                      <CreditCard size={20} className="text-chayam-earth" />
                      <span className="text-sm font-medium">Payments</span>
                    </div>
                    <span className="text-xs text-chayam-muted">{payments.filter(p => p.status === 'pending').length} Pending</span>
                  </button>
                  <button onClick={() => setActiveTab("approvals")} className="flex items-center justify-between p-6 bg-white border border-black/5 rounded-xl hover:bg-black/[0.02] transition-colors">
                    <div className="flex items-center gap-4">
                      <CheckCircle2 size={20} className="text-chayam-earth" />
                      <span className="text-sm font-medium">Approvals</span>
                    </div>
                    <span className="text-xs text-chayam-muted">{approvals.filter(a => a.status === 'pending').length} Pending</span>
                  </button>
                </div>
              </section>

              <section className="space-y-6">
                <h3 className="text-[10px] uppercase tracking-[0.3em] font-bold text-chayam-muted border-b border-black/5 pb-4">Project Details</h3>
                <div className="grid grid-cols-2 gap-8">
                  <div>
                    <h4 className="text-[8px] uppercase tracking-widest text-chayam-muted mb-1">Location</h4>
                    <p className="text-sm font-medium">{activeProject.location || "Bangalore, India"}</p>
                  </div>
                  <div>
                    <h4 className="text-[8px] uppercase tracking-widest text-chayam-muted mb-1">Started</h4>
                    <p className="text-sm font-medium">Jan 2024</p>
                  </div>
                </div>
              </section>
            </div>
          )}

          {activeTab === "documents" && (
            <div className="space-y-6">
              <button onClick={() => setActiveTab("overview")} className="text-[10px] uppercase tracking-widest font-bold text-chayam-muted flex items-center gap-2">
                <ChevronLeft size={14} /> Back to Overview
              </button>
              <div className="grid gap-4">
                {documents.length === 0 ? (
                  <p className="text-center py-12 text-chayam-muted font-serif italic text-sm">No documents uploaded yet.</p>
                ) : (
                  documents.map(d => (
                    <div key={d.id} className="flex items-center justify-between p-6 bg-white border border-black/5 rounded-xl">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-chayam-bg rounded-lg flex items-center justify-center text-chayam-earth">
                          <FileText size={20} />
                        </div>
                        <div>
                          <p className="text-sm font-medium">{d.name}</p>
                          <p className="text-[10px] uppercase tracking-widest text-chayam-muted">{d.category}</p>
                        </div>
                      </div>
                      <button className="text-[10px] uppercase tracking-widest font-bold text-chayam-earth">View</button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === "payments" && (
            <div className="space-y-8">
              <button onClick={() => setActiveTab("overview")} className="text-[10px] uppercase tracking-widest font-bold text-chayam-muted flex items-center gap-2">
                <ChevronLeft size={14} /> Back to Overview
              </button>
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-white p-6 rounded-xl border border-black/5 text-center">
                  <p className="text-[8px] uppercase tracking-widest text-chayam-muted mb-1">Paid</p>
                  <p className="text-xl font-serif italic text-green-600">₹{payments.filter(p => p.status === 'paid').reduce((acc, p) => acc + p.amount, 0).toLocaleString()}</p>
                </div>
                <div className="bg-white p-6 rounded-xl border border-black/5 text-center">
                  <p className="text-[8px] uppercase tracking-widest text-chayam-muted mb-1">Pending</p>
                  <p className="text-xl font-serif italic text-chayam-earth">₹{payments.filter(p => p.status === 'pending').reduce((acc, p) => acc + p.amount, 0).toLocaleString()}</p>
                </div>
                <div className="bg-white p-6 rounded-xl border border-black/5 text-center">
                  <p className="text-[8px] uppercase tracking-widest text-chayam-muted mb-1">Total</p>
                  <p className="text-xl font-serif italic text-chayam-ink">₹{payments.reduce((acc, p) => acc + p.amount, 0).toLocaleString()}</p>
                </div>
              </div>
              <div className="space-y-4">
                {payments.length === 0 ? (
                  <p className="text-center py-12 text-chayam-muted font-serif italic text-sm">No payment records found.</p>
                ) : (
                  payments.map(p => (
                    <div key={p.id} className="flex items-center justify-between p-6 bg-white border border-black/5 rounded-xl">
                      <div className="flex items-center gap-4">
                        <div className={cn(
                          "w-10 h-10 rounded-lg flex items-center justify-center",
                          p.status === 'paid' ? "bg-green-50 text-green-600" : "bg-chayam-bg text-chayam-earth"
                        )}>
                          <IndianRupee size={20} />
                        </div>
                        <div>
                          <p className="text-sm font-medium">₹{p.amount.toLocaleString()}</p>
                          <p className="text-[10px] uppercase tracking-widest text-chayam-muted">{p.linkedStage}</p>
                        </div>
                      </div>
                      <span className={cn(
                        "text-[8px] uppercase tracking-widest font-bold px-3 py-1 rounded-full",
                        p.status === 'paid' ? "bg-green-50 text-green-600" : "bg-chayam-bg text-chayam-earth"
                      )}>{p.status}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === "approvals" && (
            <div className="space-y-6">
              <button onClick={() => setActiveTab("overview")} className="text-[10px] uppercase tracking-widest font-bold text-chayam-muted flex items-center gap-2">
                <ChevronLeft size={14} /> Back to Overview
              </button>
              <div className="space-y-4">
                {approvals.length === 0 ? (
                  <p className="text-center py-12 text-chayam-muted font-serif italic text-sm">No pending approvals.</p>
                ) : (
                  approvals.map(a => (
                    <div key={a.id} className="p-6 bg-white border border-black/5 rounded-xl space-y-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="text-sm font-medium">{a.item}</h4>
                          <p className="text-xs text-chayam-muted">{a.comments || "No comments"}</p>
                        </div>
                        <span className={cn(
                          "text-[8px] uppercase tracking-widest font-bold px-3 py-1 rounded-full",
                          a.status === 'approved' ? "bg-green-50 text-green-600" : 
                          a.status === 'rejected' ? "bg-red-50 text-red-600" : "bg-chayam-bg text-chayam-earth"
                        )}>{a.status}</span>
                      </div>
                      {user?.role === 'client' && a.status === 'pending' && (
                        <div className="flex gap-2 pt-2">
                          <button className="flex-1 py-2 bg-chayam-ink text-white text-[10px] uppercase tracking-widest font-bold rounded-lg">Approve</button>
                          <button className="flex-1 py-2 border border-black/10 text-[10px] uppercase tracking-widest font-bold rounded-lg">Request Changes</button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === "settings" && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-12"
            >
              <section className="text-center py-8">
                <div className="w-20 h-20 rounded-full bg-chayam-bg mx-auto mb-4 flex items-center justify-center overflow-hidden">
                  {user.photoURL ? (
                    <img src={user.photoURL} alt={user.name || ""} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-2xl font-serif italic text-chayam-earth">{user.name?.[0]}</span>
                  )}
                </div>
                <h2 className="font-serif text-xl text-chayam-earth italic">{user.name}</h2>
                <p className="text-sm text-chayam-muted">{user.email}</p>
                <p className="text-[10px] uppercase tracking-widest font-bold text-chayam-earth mt-2">{user.role}</p>
              </section>

              <div className="space-y-2">
                <button 
                  onClick={handleLogout}
                  className="w-full py-4 px-6 text-left flex items-center justify-between border border-black/5 hover:bg-black/[0.02] transition-colors rounded-xl"
                >
                  <span className="text-sm font-medium text-red-500">Sign Out</span>
                  <LogOut size={16} className="text-red-500" />
                </button>
              </div>

              <div className="text-center pt-12">
                <p className="text-[10px] tracking-[0.3em] uppercase text-chayam-muted">Chayam v1.1.0</p>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    );
  };

  if (showSplash) return renderSplash();
  if (!user && authReady) return renderLogin();
  if (loading) return <div className="h-screen flex items-center justify-center bg-chayam-bg"><Loader2 className="animate-spin text-chayam-earth" size={32} /></div>;

  return (
    <div className="min-h-screen bg-chayam-bg text-chayam-ink pb-32">
      <nav className="px-6 py-8 flex justify-between items-center max-w-4xl mx-auto">
        <h1 className="text-2xl font-serif italic tracking-tight">Chayam</h1>
        <div className="flex items-center gap-6">
          <button onClick={handleLogout} className="p-2 hover:bg-black/5 rounded-full"><LogOut size={20} className="text-chayam-muted" /></button>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-6">
        {user?.role === 'architect' || user?.role === 'owner' ? (
          view === "list" ? renderArchitectDashboard() : renderProjectDetail()
        ) : (
          renderProjectDetail()
        )}
      </main>

      {/* Floating Action Button for Architects */}
      {(user?.role === 'architect' || user?.role === 'owner') && activeProject && view === "detail" && activeTab === "updates" && (
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setShowAddModal(true)}
          className="fixed bottom-28 right-8 w-16 h-16 bg-chayam-earth text-white rounded-full shadow-2xl flex items-center justify-center z-50"
        >
          <Plus size={32} />
        </motion.button>
      )}

      {/* Bottom Nav (Mobile/Detail View) */}
      {activeProject && view === "detail" && (
        <nav className="fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-xl border-t border-black/5 px-6 pt-4 pb-8 flex justify-around items-center z-40">
          <button 
            onClick={() => setActiveTab("updates")}
            className={cn(
              "flex flex-col items-center gap-1.5 transition-all duration-300 w-16",
              activeTab === "updates" ? "text-chayam-earth scale-110" : "text-chayam-muted hover:text-chayam-earth"
            )}
          >
            <Clock size={20} strokeWidth={activeTab === "updates" ? 2.5 : 2} />
            <span className="text-[8px] uppercase tracking-[0.2em] font-bold">Timeline</span>
          </button>
          
          <button 
            onClick={() => setActiveTab("overview")}
            className={cn(
              "flex flex-col items-center gap-1.5 transition-all duration-300 w-20 -mt-8",
              activeTab === "overview" ? "text-chayam-earth scale-110" : "text-chayam-muted hover:text-chayam-earth"
            )}
          >
            <div className={cn(
              "p-4 rounded-full transition-all duration-500 shadow-xl",
              activeTab === "overview" ? "bg-chayam-earth text-white shadow-chayam-earth/30" : "bg-white border border-black/5 text-chayam-muted"
            )}>
              <LayoutDashboard size={28} strokeWidth={activeTab === "overview" ? 2.5 : 2} />
            </div>
            <span className="text-[8px] uppercase tracking-[0.2em] font-bold mt-1">Overview</span>
          </button>

          <button 
            onClick={() => setActiveTab("payments")}
            className={cn(
              "flex flex-col items-center gap-1.5 transition-all duration-300 w-16",
              activeTab === "payments" ? "text-chayam-earth scale-110" : "text-chayam-muted hover:text-chayam-earth"
            )}
          >
            <CreditCard size={20} strokeWidth={activeTab === "payments" ? 2.5 : 2} />
            <span className="text-[8px] uppercase tracking-[0.2em] font-bold">Payments</span>
          </button>

          <button 
            onClick={() => setActiveTab("settings")}
            className={cn(
              "flex flex-col items-center gap-1.5 transition-all duration-300 w-16",
              activeTab === "settings" ? "text-chayam-earth scale-110" : "text-chayam-muted hover:text-chayam-earth"
            )}
          >
            <Settings size={20} strokeWidth={activeTab === "settings" ? 2.5 : 2} />
            <span className="text-[8px] uppercase tracking-[0.2em] font-bold">Settings</span>
          </button>
        </nav>
      )}

      {/* Add Update Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowAddModal(false)} className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
            <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", damping: 25, stiffness: 200 }} className="relative w-full max-w-lg bg-chayam-bg rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl">
              <div className="p-8">
                <div className="flex justify-between items-center mb-8">
                  <h3 className="text-2xl font-serif">New Update</h3>
                  <button onClick={() => setShowAddModal(false)} className="p-2"><X size={24} /></button>
                </div>
                <form onSubmit={handleAddUpdate} className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-widest font-bold text-chayam-muted">Current Stage</label>
                    <select name="stage" className="w-full bg-black/5 border-none rounded-xl px-4 py-3 focus:ring-2 focus:ring-chayam-earth transition-all">
                      {STAGES.map(s => <option key={s.id} value={s.label}>{s.label}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-widest font-bold text-chayam-muted">Note</label>
                    <textarea name="note" required rows={3} placeholder="What happened today?" className="w-full bg-black/5 border-none rounded-xl px-4 py-3 focus:ring-2 focus:ring-chayam-earth transition-all resize-none" />
                  </div>
                  <div className="p-8 border-2 border-dashed border-black/10 rounded-2xl flex flex-col items-center justify-center space-y-3 text-chayam-muted hover:bg-black/5 transition-colors cursor-pointer">
                    <Upload size={24} />
                    <span className="text-xs font-medium">Upload Photo/Video</span>
                  </div>
                  <button type="submit" disabled={isUploading} className="w-full bg-chayam-earth text-white py-4 rounded-xl font-bold tracking-widest uppercase text-xs flex items-center justify-center space-x-2 disabled:opacity-50">
                    {isUploading ? <Loader2 className="animate-spin" size={20} /> : "Post Update"}
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
