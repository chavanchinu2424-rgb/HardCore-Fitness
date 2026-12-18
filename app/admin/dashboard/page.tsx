'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, getDocs, getDoc, addDoc, updateDoc, doc, onSnapshot, writeBatch } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';

type Member = {
  id: string;
  userId?: string;
  memberId: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  gender: string;
  dateOfBirth?: string;
  age?: string;
  contactNo: string;
  address?: string;
  aadharNo?: string;
  email?: string;
  personalTrainer?: string;
  height?: string;
  weight?: string;
  endDate: string;
  pendingFees: number;
  totalFees: number;
  paidFees: number;
  joiningDate: string;
  photoUrl?: string;
  photoPublicId?: string;
  maritalStatus?: string;
  alternateContact?: string;
  membershipTransformation?: boolean;
  inTime?: string;
  outTime?: string;
  lastAttendanceDate?: string;
};

type Enquiry = {
  id: string;
  enquiryId: string;
  enquiryDate: string;
  replyDate: string;
  fitnessGoal: string;
  enquiryType: string;
  firstName: string;
  middleName: string;
  lastName: string;
  gender: string;
  dateOfBirth: string;
  feedback: string;
  address: string;
  contactNo: string;
  alternateContact: string;
  email: string;
  handledBy: string;
};

type Trainer = {
  id: string;
  trainerId: string;
  joiningDate: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  gender: string;
  dateOfBirth: string;
  maritalStatus: string;
  address: string;
  contactNo: string;
  alternateContact: string;
  email: string;
};

type NewRegistration = {
  id: string;
  role?: string;
  email?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  gender?: string;
  dateOfBirth?: string;
  age?: string | number;
  address?: string;
  contactNo?: string;
  alternateContact?: string;
  personalTrainer?: string;
  height?: string | number;
  weight?: string | number;
  photoUrl?: string;
  photoPublicId?: string;
  createdAt?: unknown;
};

const toDateInputValue = (value?: string) => {
  if (!value) return '';
  const trimmed = value.trim();
  if (/^\\d{4}-\\d{2}-\\d{2}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/^(\\d{1,2})[-/](\\d{1,2})[-/](\\d{4})$/);
  if (match) return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
  return '';
};

export default function AdminPanel() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  // Verify the signed-in Firebase user and their Firestore role before
  // displaying the admin dashboard or starting any admin data listeners.
  useEffect(() => {
    let isCurrent = true;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        if (isCurrent) {
          setIsAdmin(false);
          setAuthChecked(true);
          router.replace('/login');
        }
        return;
      }

      try {
        const userProfile = await getDoc(doc(db, 'users', user.uid));
        const role = userProfile.exists() ? userProfile.data().role : null;

        if (!isCurrent) return;

        if (role === 'admin') {
          setIsAdmin(true);
          setAuthChecked(true);
          return;
        }

        setIsAdmin(false);
        setAuthChecked(true);
        if (role === 'member') {
          router.replace('/member/dashboard');
        } else {
          router.replace('/login');
        }
      } catch (error) {
        console.error('Unable to verify the signed-in user role:', error);
        if (isCurrent) {
          setIsAdmin(false);
          setAuthChecked(true);
          router.replace('/login');
        }
      }
    });

    return () => {
      isCurrent = false;
      unsubscribe();
    };
  }, [router]);

  const [activeTab, setActiveTab] = useState<'members' | 'newRegistrations' | 'register' | 'enquiry' | 'trainer' | 'payment' | 'dashboard' | 'attendance' | 'updateMember'>('members');
  
  // Specific Directory Search Fields
  const [searchMemberId, setSearchMemberId] = useState('');
  const [searchMemberName, setSearchMemberName] = useState('');
  const [searchContactNo, setSearchContactNo] = useState('');

  const [selectedFilter, setSelectedFilter] = useState('All Members');
  const [filterSearchQuery, setFilterSearchQuery] = useState('');
  const [isHoveredFilter, setIsHoveredFilter] = useState(false);
  
  const [members, setMembers] = useState<Member[]>([]);
  const [newRegistrations, setNewRegistrations] = useState<NewRegistration[]>([]);
  const [selectedRegistrationUid, setSelectedRegistrationUid] = useState('');
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState('');

  // Profile details modal (read-only attendance details)
  const [selectedMemberDetail, setSelectedMemberDetail] = useState<Member | null>(null);

  // Separate daily-attendance workflow and member-update workflow
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [attendanceMemberIdSearch, setAttendanceMemberIdSearch] = useState('');
  const [attendanceMemberNameSearch, setAttendanceMemberNameSearch] = useState('');
  const [attendanceContactSearch, setAttendanceContactSearch] = useState('');
  const [attendanceMember, setAttendanceMember] = useState<Member | null>(null);
  const [updateMemberSearch, setUpdateMemberSearch] = useState('');
  const [selectedUpdateMember, setSelectedUpdateMember] = useState<Member | null>(null);
  const [updateMessage, setUpdateMessage] = useState('');
  const [updatePhotoPreview, setUpdatePhotoPreview] = useState('');
  const [updatePhotoFile, setUpdatePhotoFile] = useState<File | null>(null);
  const [regPhotoFile, setRegPhotoFile] = useState<File | null>(null);

  // "Already Enquired?" Auto-fill lookup state
  const [enquiryPhoneSearch, setEnquiryPhoneSearch] = useState('');
  const [enquiryFoundMsg, setEnquiryFoundMsg] = useState('');

  // Registration Form State
  const [regData, setRegData] = useState({
    memberId: '',
    joiningDate: '',
    endDate: '',
    firstName: '',
    middleName: '',
    lastName: '',
    gender: '',
    dateOfBirth: '',
    age: '',
    address: '',
    contactNo: '',
    aadharNo: '',
    email: '',
    personalTrainer: '',
    height: '',
    weight: '',
    totalFees: '',
    paidFees: '',
    pendingFees: 0,
    photoUrl: '',
    photoPublicId: '',
    alreadyEnquired: false,
  });

  // Enquiry Form State
  const [enquiryData, setEnquiryData] = useState({
    enquiryId: '',
    enquiryDate: '',
    replyDate: '',
    fitnessGoal: '',
    enquiryType: '',
    firstName: '',
    middleName: '',
    lastName: '',
    gender: '',
    dateOfBirth: '',
    feedback: '',
    address: '',
    contactNo: '',
    alternateContact: '',
    email: '',
    handledBy: '',
  });

  // Trainer Registration Form State
  const [trainerData, setTrainerData] = useState({
    trainerId: '',
    joiningDate: '',
    firstName: '',
    middleName: '',
    lastName: '',
    gender: '',
    dateOfBirth: '',
    maritalStatus: '',
    address: '',
    contactNo: '',
    alternateContact: '',
    email: '',
  });

  // Make Payment Form State. Keep member-specific fields empty until a real
  // Member ID is entered and matched against the live Firebase member list.
  const [paymentData, setPaymentData] = useState({
    memberId: '',
    memberName: '',
    contactNo: '',
    includePT: false,
    includeGym: false,
    receiptNo: '',
    receiptDate: '',
    tax: '',
    taxType: '',
    paymentType: '',
    discountAmount: '',
    startDate: '',
    endDate: '',
    dueDate: '',
    totalFees: '',
    alreadyPaidFees: '',
    paidFees: '',
    pendingFees: '',
    totalGrossFees: '',
    taxAmount: '',
    finalAmountWithTax: '',
    advanceAmount: '',
    paymentMode: '',
    chequeNo: '',
    chequeDate: '',
    narration: '',
  });

  // Form IDs and dates intentionally remain blank on initial render.
  // The user enters them explicitly; no sample/random values are injected.

  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Safe client-side initializers
// Dashboard date state
const [todayForDashboard, setTodayForDashboard] = useState("");

useEffect(() => {
  setTodayForDashboard(new Date().toISOString().split("T")[0]);
}, []);

// Dashboard metrics derived from Firebase member records
const activeMembersCount = members.filter(
  (m) =>
    Number(m.pendingFees) === 0 &&
    !(m.endDate && todayForDashboard && m.endDate < todayForDashboard)
).length;

const pendingMembersCount = members.filter(
  (m) => Number(m.pendingFees) > 0
).length;

const totalPendingFees = members.reduce(
  (sum, m) => sum + (Number(m.pendingFees) || 0),
  0
);

  // Fetch all data from Firebase
  const fetchData = async () => {
    setLoading(true);
    try {
      const memberSnapshot = await getDocs(collection(db, 'members'));
      const memberList: Member[] = [];
      memberSnapshot.forEach((docSnap) => {
        memberList.push({ id: docSnap.id, ...docSnap.data() } as Member);
      });
      setMembers(memberList);

      const enquirySnapshot = await getDocs(collection(db, 'enquiries'));
      const enquiryList: Enquiry[] = [];
      enquirySnapshot.forEach((docSnap) => {
        enquiryList.push({ id: docSnap.id, ...docSnap.data() } as Enquiry);
      });
      setEnquiries(enquiryList);

      const trainerSnapshot = await getDocs(collection(db, 'trainers'));
      const trainerList: Trainer[] = [];
      trainerSnapshot.forEach((docSnap) => {
        trainerList.push({ id: docSnap.id, ...docSnap.data() } as Trainer);
      });
      setTrainers(trainerList);
    } catch (err) {
      console.error("Error fetching data:", err);
    } finally {
      setLoading(false);
    }
  };

  // Live Firebase listeners: lists update automatically after changes from this
  // page or another connected client. Keep fetchData for the existing Refresh buttons.
  useEffect(() => {
    // Do not read admin collections until Firebase Authentication and the
    // Firestore admin role have both been verified.
    if (!authChecked || !isAdmin) return;

    setLoading(true);
    setDataError('');

    let firstMembers = false;
    let firstEnquiries = false;
    let firstTrainers = false;
    const finishInitialLoad = () => {
      if (firstMembers && firstEnquiries && firstTrainers) setLoading(false);
    };

    const stopMembers = onSnapshot(
      collection(db, 'members'),
      (snapshot) => {
        const rows = snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Member));
        setMembers(rows);
        firstMembers = true;
        finishInitialLoad();
      },
      (error) => {
        console.error('Live members listener failed:', error);
        setDataError('Could not load member records. Check your connection and Firebase permissions.');
        firstMembers = true;
        finishInitialLoad();
      }
    );

    const stopEnquiries = onSnapshot(
      collection(db, 'enquiries'),
      (snapshot) => {
        const rows = snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Enquiry));
        setEnquiries(rows);
        firstEnquiries = true;
        finishInitialLoad();
      },
      (error) => {
        console.error('Live enquiries listener failed:', error);
        setDataError('Could not load enquiry records. Check your connection and Firebase permissions.');
        firstEnquiries = true;
        finishInitialLoad();
      }
    );

    const stopRegistrations = onSnapshot(
      collection(db, 'users'),
      (snapshot) => {
        const rows = snapshot.docs
          .map((item) => ({ id: item.id, ...item.data() } as NewRegistration))
          .filter((item) => item.role === 'member');
        setNewRegistrations(rows);
      },
      (error) => {
        console.error('Live new-registrations listener failed:', error);
        setDataError('Could not load new member registrations. Check Firestore permissions.');
      }
    );

    const stopTrainers = onSnapshot(
      collection(db, 'trainers'),
      (snapshot) => {
        const rows = snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Trainer));
        setTrainers(rows);
        firstTrainers = true;
        finishInitialLoad();
      },
      (error) => {
        console.error('Live trainers listener failed:', error);
        setDataError('Could not load trainer records. Check your connection and Firebase permissions.');
        firstTrainers = true;
        finishInitialLoad();
      }
    );

    return () => {
      stopMembers();
      stopEnquiries();
      stopTrainers();
      stopRegistrations();
    };
  }, [authChecked, isAdmin]);

  // Populate member-linked payment fields from the live Firebase records.
  // Clear old member values if the ID is removed or does not match a record.
  useEffect(() => {
    const query = paymentData.memberId.trim().toLowerCase();
    if (!query) {
      setPaymentData((prev) => ({
        ...prev, memberName: '', contactNo: '', totalFees: '',
        alreadyPaidFees: '', paidFees: '', pendingFees: '',
        totalGrossFees: '', finalAmountWithTax: '',
        startDate: '', endDate: '', dueDate: '',
      }));
      return;
    }

    const found = members.find(
      (member) => (member.memberId || '').trim().toLowerCase() === query
    );
    if (!found) {
      setPaymentData((prev) => ({
        ...prev, memberName: '', contactNo: '', totalFees: '',
        alreadyPaidFees: '', paidFees: '', pendingFees: '',
        totalGrossFees: '', finalAmountWithTax: '',
        startDate: '', endDate: '', dueDate: '',
      }));
      return;
    }

    const total = Number(found.totalFees) || 0;
    const alreadyPaid = Number(found.paidFees) || 0;
    const pending = Number(found.pendingFees);
    setPaymentData((prev) => ({
      ...prev,
      memberName: [found.firstName, found.middleName, found.lastName].filter(Boolean).join(' '),
      contactNo: found.contactNo || '',
      totalFees: String(total),
      alreadyPaidFees: String(alreadyPaid),
      paidFees: String(alreadyPaid),
      pendingFees: (Number.isFinite(pending) ? pending : Math.max(0, total - alreadyPaid)).toFixed(2),
      totalGrossFees: String(Math.max(0, total - (Number(prev.discountAmount) || 0)).toFixed(2)),
      finalAmountWithTax: String(Math.max(0, total - (Number(prev.discountAmount) || 0)).toFixed(2)),
      startDate: found.joiningDate || '',
      endDate: found.endDate || '',
      dueDate: found.endDate || '',
    }));
  }, [paymentData.memberId, members]);


  // Prepare a public registration for admin membership activation.
  // Upload member photos through the server-side Cloudinary API.
  // The Cloudinary secret remains on the server and is never exposed here.
  const uploadMemberPhoto = async (file: File, targetUid: string) => {
    const signedInUser = auth.currentUser;
    if (!signedInUser) throw new Error('Your admin session has expired. Please sign in again.');

    const token = await signedInUser.getIdToken();
    const formData = new FormData();
    formData.append('file', file);
    formData.append('purpose', 'admin');
    formData.append('targetUid', targetUid);

    const response = await fetch('/api/member-photo', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const result = await response.json();

    if (!response.ok || !result?.success || !result?.photoUrl) {
      throw new Error(result?.error || result?.message || 'Member photo upload failed.');
    }

    return {
      photoUrl: String(result.photoUrl),
      photoPublicId: result.photoPublicId ? String(result.photoPublicId) : '',
    };
  };

  // No second Firebase Authentication account is created.
  const handlePrepareMembership = (registration: NewRegistration) => {
    setSelectedRegistrationUid(registration.id);
    setRegPhotoFile(null);
    setRegData({
      memberId: '', joiningDate: '', endDate: '',
      firstName: registration.firstName || '',
      middleName: registration.middleName || '',
      lastName: registration.lastName || '',
      gender: registration.gender || '',
      dateOfBirth: registration.dateOfBirth || '',
      age: String(registration.age || ''),
      address: registration.address || '',
      contactNo: registration.contactNo || '',
      aadharNo: '',
      email: registration.email || '',
      personalTrainer: registration.personalTrainer || '',
      height: String(registration.height || ''),
      weight: String(registration.weight || ''),
      totalFees: '', paidFees: '0', pendingFees: 0,
      photoUrl: registration.photoUrl || '',
      photoPublicId: registration.photoPublicId || '',
      alreadyEnquired: false,
    });
    setSuccessMsg('Registration details loaded. Enter the Member ID, dates and fees to activate membership.');
    setActiveTab('register');
  };

  // Link a registration to a membership record that the admin has already
  // created manually. The existing Firestore document ID is preserved.
  const handleLinkExistingMembership = async (registration: NewRegistration) => {
    const enteredMemberId = window.prompt(`Enter the existing Member ID for ${[registration.firstName, registration.lastName].filter(Boolean).join(' ')}:`);
    if (!enteredMemberId?.trim()) return;
    const existing = members.find((item) => item.memberId?.trim().toLowerCase() === enteredMemberId.trim().toLowerCase());
    if (!existing) {
      window.alert('No existing membership was found with that Member ID. Check the ID and try again.');
      return;
    }
    if (existing.userId && existing.userId !== registration.id) {
      window.alert('This membership is already linked to another account. No changes were made.');
      return;
    }
    try {
      const linkedPhotoFields = {
        photoUrl: registration.photoUrl || existing.photoUrl || '',
        photoPublicId: registration.photoPublicId || existing.photoPublicId || '',
      };
      await updateDoc(doc(db, 'members', existing.id), {
        userId: registration.id,
        ...linkedPhotoFields,
      });
      // The member dashboard reads its avatar from users/{uid}, so keep it in sync too.
      await updateDoc(doc(db, 'users', registration.id), linkedPhotoFields);
      window.alert(`Successfully linked ${registration.email || registration.firstName || 'the member'} to Member ID ${existing.memberId}.`);
    } catch (error) {
      console.error('Could not link existing membership:', error);
      window.alert('Could not link this membership. Check Firestore permissions and try again.');
    }
  };

  const handleAdminLogout = async () => {
    try {
      await signOut(auth);
      router.replace('/login');
    } catch (error) {
      console.error('Admin logout failed:', error);
      window.alert('Unable to log out. Please try again.');
    }
  };

  // Preview the selected file locally; upload it to Cloudinary on form submit.
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      window.alert('Please choose a JPEG, PNG, or WebP image.');
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      window.alert('Please choose an image smaller than 5 MB.');
      e.target.value = '';
      return;
    }
    setRegPhotoFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setRegData(prev => ({ ...prev, photoUrl: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  // Form Handlers
  const handleRegChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const val = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;
    setRegData(prev => {
      const updated = { ...prev, [name]: val };
      if (name === 'totalFees' || name === 'paidFees') {
        const total = parseFloat(name === 'totalFees' ? (value as string) : prev.totalFees) || 0;
        const paid = parseFloat(name === 'paidFees' ? (value as string) : prev.paidFees) || 0;
        updated.pendingFees = Math.max(0, total - paid);
      }
      return updated;
    });
  };

  const handleEnquiryChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setEnquiryData(prev => ({ ...prev, [name]: value }));
  };

  const handleTrainerChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setTrainerData(prev => ({ ...prev, [name]: value }));
  };

  const handlePaymentChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    const val = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;
    setPaymentData(prev => {
      if (name === 'advanceAmount') {
        const previouslyPaid = Number(prev.alreadyPaidFees || 0);
        const total = Number(prev.totalFees || 0);
        const amountNow = Number(value || 0);
        const newPaid = previouslyPaid + amountNow;
        return {
          ...prev,
          advanceAmount: value,
          paidFees: String(newPaid),
          pendingFees: String(Math.max(0, total - newPaid)),
        };
      }
      return { ...prev, [name]: val };
    });
  };

  // Fetch Enquiry Data into Registration if "Already Enquired" is used
  const handleFetchEnquiryData = () => {
    const enquiryQuery = enquiryPhoneSearch.trim().toLowerCase();
    const found = enquiries.find(eq => (eq.contactNo || '').trim() === enquiryPhoneSearch.trim() || (eq.firstName || '').trim().toLowerCase() === enquiryQuery || (eq.enquiryId || '').trim().toLowerCase() === enquiryQuery);
    if (found) {
      setRegData(prev => ({
        ...prev,
        firstName: found.firstName,
        middleName: found.middleName,
        lastName: found.lastName,
        gender: found.gender,
        dateOfBirth: found.dateOfBirth,
        address: found.address,
        contactNo: found.contactNo,
        email: found.email,
        alreadyEnquired: true,
      }));
      setEnquiryFoundMsg('Enquiry record loaded successfully!');
      setTimeout(() => setEnquiryFoundMsg(''), 3000);
    } else {
      alert('No matching enquiry found with that phone number or name.');
    }
  };

  // Submissions with clean field resets and auto-redirect to payment
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let savedPhoto = {
        photoUrl: regData.photoUrl,
        photoPublicId: regData.photoPublicId,
      };
      if (regPhotoFile) {
        const photoTargetUid = selectedRegistrationUid || auth.currentUser?.uid;
        if (!photoTargetUid) throw new Error('Your admin session has expired. Please sign in again.');
        savedPhoto = await uploadMemberPhoto(regPhotoFile, photoTargetUid);
      }

      await addDoc(collection(db, 'members'), {
        ...regData,
        ...savedPhoto,
        ...(selectedRegistrationUid ? { userId: selectedRegistrationUid } : {}),
        totalFees: parseFloat(regData.totalFees) || 0,
        paidFees: parseFloat(regData.paidFees) || 0,
        inTime: 'Not Checked In',
        outTime: '---',
        lastAttendanceDate: new Date().toISOString().split('T')[0],
      });
      
      setSelectedRegistrationUid('');
      setRegPhotoFile(null);
      const registeredId = regData.memberId;
      const registeredName = `${regData.firstName} ${regData.lastName}`;
      const registeredPhone = regData.contactNo;
      const registeredTotal = regData.totalFees;
      const registeredPaid = regData.paidFees;
      const registeredPending = regData.pendingFees;

      setSuccessMsg(`Member ID ${registeredId} registered successfully! Redirecting to Payment...`);
      fetchData();

      setRegData({
        memberId: '',
        joiningDate: '',
        endDate: '',
        firstName: '',
        middleName: '',
        lastName: '',
        gender: '',
        dateOfBirth: '',
        age: '',
        address: '',
        contactNo: '',
        aadharNo: '',
        email: '',
        personalTrainer: '',
        height: '',
        weight: '',
        totalFees: '',
        paidFees: '',
        pendingFees: 0,
        photoUrl: '',
        photoPublicId: '',
        alreadyEnquired: false,
      });

      setTimeout(() => {
        setPaymentData(prev => ({
          ...prev,
          memberId: registeredId,
          memberName: registeredName,
          contactNo: registeredPhone,
          totalFees: registeredTotal,
          alreadyPaidFees: registeredPaid,
          paidFees: registeredPaid,
          pendingFees: `${registeredPending}.00`,
          advanceAmount: '',
        }));
        setSuccessMsg('');
        setActiveTab('payment');
      }, 1500);

    } catch (err: any) { alert(err.message); } finally { setSubmitting(false); }
  };

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'enquiries'), enquiryData);
      setSuccessMsg('Enquiry saved successfully!');
      fetchData();
      setEnquiryData({
        enquiryId: '',
        enquiryDate: '',
        replyDate: '',
        fitnessGoal: '',
        enquiryType: '',
        firstName: '',
        middleName: '',
        lastName: '',
        gender: '',
        dateOfBirth: '',
        feedback: '',
        address: '',
        contactNo: '',
        alternateContact: '',
        email: '',
        handledBy: '',
      });
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err: any) { alert(err.message); } finally { setSubmitting(false); }
  };

  const handleTrainerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'trainers'), trainerData);
      setSuccessMsg('Personal Trainer registered successfully!');
      fetchData();
      setTrainerData({
        trainerId: '',
        joiningDate: '',
        firstName: '',
        middleName: '',
        lastName: '',
        gender: '',
        dateOfBirth: '',
        maritalStatus: '',
        address: '',
        contactNo: '',
        alternateContact: '',
        email: '',
      });
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err: any) { alert(err.message); } finally { setSubmitting(false); }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const memberIdQuery = paymentData.memberId.trim().toLowerCase();
      const matchingMember = members.find(
        (member) => (member.memberId || '').trim().toLowerCase() === memberIdQuery
      );
      if (!matchingMember) {
        throw new Error('No existing member record matches this Member ID. Select a valid member before recording payment.');
      }

      const amountPaidNow = Number(paymentData.advanceAmount);
      const totalFees = Number(matchingMember.totalFees) || Number(paymentData.totalFees) || 0;
      const previousPaidFees = Number(matchingMember.paidFees) || 0;
      const currentPendingFees = Math.max(0, totalFees - previousPaidFees);

      if (!Number.isFinite(amountPaidNow) || amountPaidNow <= 0) {
        throw new Error('Enter a valid positive amount in Amount Paid Now.');
      }
      if (amountPaidNow > currentPendingFees) {
        throw new Error(`The payment amount cannot exceed the remaining balance of ₹${currentPendingFees.toLocaleString('en-IN')}.`);
      }

      const updatedPaidFees = previousPaidFees + amountPaidNow;
      const updatedPendingFees = Math.max(0, totalFees - updatedPaidFees);
      const paymentRef = doc(collection(db, 'payments'));
      const memberRef = doc(db, 'members', matchingMember.id);
      const batch = writeBatch(db);

      batch.update(memberRef, {
        paidFees: updatedPaidFees,
        pendingFees: updatedPendingFees,
      });
      batch.set(paymentRef, {
        ...paymentData,
        amountPaidNow,
        previousPaidFees,
        totalFees,
        paidFees: updatedPaidFees,
        pendingFees: updatedPendingFees,
        memberDocumentId: matchingMember.id,
        recordedAt: new Date(),
      });
      await batch.commit();

      setSuccessMsg(`Payment of ₹${amountPaidNow.toLocaleString('en-IN')} recorded. Remaining balance: ₹${updatedPendingFees.toLocaleString('en-IN')}.`);
      await fetchData();
      window.print();
      
      setPaymentData({
        memberId: '',
        memberName: '',
        contactNo: '',
        includePT: false,
        includeGym: false,
        receiptNo: '',
        receiptDate: '',
        tax: '',
        taxType: '',
        paymentType: '',
        discountAmount: '',
        startDate: '',
        endDate: '',
        dueDate: '',
        totalFees: '',
        alreadyPaidFees: '',
        paidFees: '',
        pendingFees: '',
        totalGrossFees: '',
        taxAmount: '',
        finalAmountWithTax: '',
        advanceAmount: '',
        paymentMode: '',
        chequeNo: '',
        chequeDate: '',
        narration: '',
      });
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err: any) { alert(err.message); } finally { setSubmitting(false); }
  };

  // Log attendance time from modal
  const handleLogAttendanceModal = async (memberId: string, type: 'IN' | 'OUT'): Promise<boolean> => {
    const timeString = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const todayStr = new Date().toISOString().split('T')[0];
    try {
      const ref = doc(db, 'members', memberId);
      const update = type === 'IN' ? { inTime: timeString, lastAttendanceDate: todayStr } : { outTime: timeString };
      await updateDoc(ref, update);
      fetchData();
      if (selectedMemberDetail?.id === memberId) {
        setSelectedMemberDetail(prev => prev ? { ...prev, ...update } : null);
      }
      alert(`Successfully marked ${type} at ${timeString}`);
      return true;
    } catch (err) {
      console.error('Failed to record attendance timestamp:', err);
      alert('Failed to record attendance timestamp.');
      return false;
    }
  };

  // Save edits to an existing Firebase member record. The document ID comes
  // from the loaded record, not from the editable Member ID field.
  const handleUpdateMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUpdateMember) return;
    setSubmitting(true);
    setUpdateMessage('');
    try {
      const { id, ...memberFields } = selectedUpdateMember;
      let photoFields = {
        photoUrl: memberFields.photoUrl || '',
        photoPublicId: memberFields.photoPublicId || '',
      };

      if (updatePhotoFile) {
        const photoTargetUid = selectedUpdateMember.userId || auth.currentUser?.uid;
        if (!photoTargetUid) throw new Error('Your admin session has expired. Please sign in again.');
        photoFields = await uploadMemberPhoto(updatePhotoFile, photoTargetUid);
      }

      const updatedMemberFields = {
        ...memberFields,
        ...photoFields,
        totalFees: Number(memberFields.totalFees) || 0,
        paidFees: Number(memberFields.paidFees) || 0,
        pendingFees: Number(memberFields.pendingFees) || 0,
      };

      await updateDoc(doc(db, 'members', id), updatedMemberFields);

      // Keep the member portal's users/{uid} profile photo in sync.
      if (selectedUpdateMember.userId) {
        await updateDoc(doc(db, 'users', selectedUpdateMember.userId), photoFields);
      }

      setSelectedUpdateMember(prev => prev ? { ...prev, ...photoFields } : prev);
      setUpdatePhotoFile(null);
      setUpdatePhotoPreview('');
      setUpdateMessage('Member information and profile photo updated successfully.');
      await fetchData();
    } catch (err) {
      console.error('Failed to update member:', err);
      setUpdateMessage('Could not update this member. Check Firebase permissions and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateMemberChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const target = e.target;
    const { name, value } = target;
    const nextValue = target instanceof HTMLInputElement && target.type === 'checkbox'
      ? target.checked
      : value;
    setSelectedUpdateMember(prev => {
      if (!prev) return prev;
      const next = { ...prev, [name]: nextValue } as Member;
      if (name === 'totalFees' || name === 'paidFees') {
        const total = Number(name === 'totalFees' ? value : next.totalFees) || 0;
        const paid = Number(name === 'paidFees' ? value : next.paidFees) || 0;
        next.pendingFees = Math.max(0, total - paid);
      }
      return next;
    });
  };

  // Attendance search fields are independent. If multiple fields are filled,
  // all filled fields must match the same member.
  const attendanceMatches = members.filter((m) => {
    const idQuery = attendanceMemberIdSearch.trim().toLowerCase();
    const nameQuery = attendanceMemberNameSearch.trim().toLowerCase();
    const contactQuery = attendanceContactSearch.trim().toLowerCase();
    if (!idQuery && !nameQuery && !contactQuery) return false;
    const name = [m.firstName, m.middleName, m.lastName].filter(Boolean).join(' ').toLowerCase();
    return (!idQuery || (m.memberId || '').toLowerCase().includes(idQuery)) &&
      (!nameQuery || name.includes(nameQuery)) &&
      (!contactQuery || (m.contactNo || '').toLowerCase().includes(contactQuery));
  });

  const updateMemberMatches = members.filter((m) => {
    const q = updateMemberSearch.trim().toLowerCase();
    if (!q) return false;
    const name = [m.firstName, m.middleName, m.lastName].filter(Boolean).join(' ').toLowerCase();
    return (m.memberId || '').toLowerCase().includes(q) || name.includes(q) || (m.contactNo || '').includes(q);
  });

  // Specific Filter & Multi-Field Search Logic
  const filteredMembers = members.filter((m) => {
    const idQuery = searchMemberId.trim().toLowerCase();
    const nameQuery = searchMemberName.trim().toLowerCase();
    const contactQuery = searchContactNo.trim();
    const generalQuery = filterSearchQuery.trim().toLowerCase();
    const fullName = [m.firstName, m.middleName, m.lastName].filter(Boolean).join(' ').toLowerCase();

    const matchId = !idQuery || (m.memberId || '').toLowerCase().includes(idQuery);
    const matchName = !nameQuery || fullName.includes(nameQuery);
    const matchContact = !contactQuery || (m.contactNo || '').includes(contactQuery);
    const matchFilterSearch = !generalQuery ||
      (m.memberId || '').toLowerCase().includes(generalQuery) ||
      fullName.includes(generalQuery) ||
      (m.contactNo || '').includes(generalQuery) ||
      (m.endDate || '').toLowerCase().includes(generalQuery);
    const isMatch = matchId && matchName && matchContact && matchFilterSearch;

    const todayStr = new Date().toISOString().split('T')[0];
    const todayDate = new Date(`${todayStr}T00:00:00`);
    const lastAttend = m.lastAttendanceDate ? new Date(`${m.lastAttendanceDate}T00:00:00`) : new Date('2020-01-01T00:00:00');
    const diffDays = Math.floor((todayDate.getTime() - lastAttend.getTime()) / (1000 * 60 * 60 * 24));
    const isExpired = Boolean(m.endDate && m.endDate < todayStr);
    const isActive = Number(m.pendingFees) === 0 && !isExpired;

    if (selectedFilter === 'Pending Fees') return isMatch && Number(m.pendingFees) > 0;
    if (selectedFilter === 'Active Members') return isMatch && isActive;
    if (selectedFilter === 'Inactive Members') return isMatch && !isActive;
    if (selectedFilter === 'Absent Mem List') return isMatch && diffDays >= 3;
    if (selectedFilter === 'By Package End Date') return isMatch && Boolean(m.endDate) && (!generalQuery || (m.endDate || '').includes(generalQuery));
    return isMatch;
  });



  // Keep the dashboard hidden while the user's authentication and role are
  // being checked. Non-admin users are redirected by the effect above.
  if (!authChecked || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-950 px-6 text-white">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-white/20 border-t-red-600" />
          <p className="text-sm font-semibold">Verifying admin access...</p>
        </div>
      </div>
    );
  }

  return (
  <div
    className="relative flex min-h-screen flex-col overflow-x-hidden
      text-neutral-900 selection:bg-red-600 selection:text-white"
    style={{
      backgroundImage:
        "linear-gradient(rgba(248,250,252,0.94), rgba(248,250,252,0.97)), url('/gym-background.png')",
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
      backgroundAttachment: 'fixed',
    }}
  >
    {/* Background watermark */}
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 flex
        items-center justify-center overflow-hidden opacity-[0.04]"
    >
      <img
        src="/logo.png"
        alt=""
        className="w-[45vw] max-w-xl object-contain"
      />
    </div>

      {/* MODERN SaaS HEADER NAVBAR */}
      <header className="hf-app-header bg-white/90 backdrop-blur-md border-b border-slate-200 px-6 py-4 flex flex-col md:flex-row justify-between items-center gap-4 sticky top-0 z-50 shadow-xs print:hidden">
        <div className="flex items-center gap-3">
          <div className="bg-red-600 text-white font-black px-3.5 py-2 rounded-xl uppercase tracking-wider text-sm shadow-md shadow-red-600/20">
            HF
          </div>
          <div>
            <h1 className="font-black tracking-wider text-base uppercase text-neutral-900">
              Hardcore <span className="text-red-600">Fitness</span>
            </h1>
            <p className="text-[10px] text-neutral-400 uppercase tracking-widest font-extrabold">Management Suite</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="hf-primary-nav flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-2xl border border-slate-200/80 shadow-inner flex-wrap justify-center">
          <button onClick={() => setActiveTab('members')} className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all duration-300 ${activeTab === 'members' ? 'bg-red-600 text-white shadow-md shadow-red-600/30' : 'text-neutral-600 hover:text-neutral-900 hover:bg-white'}`}>
            📊 Directory
          </button>
          <button onClick={() => setActiveTab('newRegistrations')} className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all duration-300 ${activeTab === 'newRegistrations' ? 'bg-red-600 text-white shadow-md shadow-red-600/30' : 'text-neutral-600 hover:text-neutral-900 hover:bg-white'}`}>
            🆕 New Registrations ({newRegistrations.length})
          </button>
          <button onClick={() => setActiveTab('register')} className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all duration-300 ${activeTab === 'register' ? 'bg-red-600 text-white shadow-md shadow-red-600/30' : 'text-neutral-600 hover:text-neutral-900 hover:bg-white'}`}>
            ➕ Register
          </button>
          <button onClick={() => setActiveTab('trainer')} className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all duration-300 ${activeTab === 'trainer' ? 'bg-red-600 text-white shadow-md shadow-red-600/30' : 'text-neutral-600 hover:text-neutral-900 hover:bg-white'}`}>
            🏋️ Personal Trainer
          </button>
          <button onClick={() => setActiveTab('payment')} className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all duration-300 ${activeTab === 'payment' ? 'bg-red-600 text-white shadow-md shadow-red-600/30' : 'text-neutral-600 hover:text-neutral-900 hover:bg-white'}`}>
            💳 Make Payment
          </button>
          <button onClick={() => setActiveTab('enquiry')} className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all duration-300 ${activeTab === 'enquiry' ? 'bg-red-600 text-white shadow-md' : 'text-neutral-600 hover:text-neutral-900 hover:bg-white'}`}>
            📋 Enquiry
          </button>
          <button onClick={() => { setAttendanceSearch(''); setAttendanceMemberIdSearch(''); setAttendanceMemberNameSearch(''); setAttendanceContactSearch(''); setAttendanceMember(null); setActiveTab('attendance'); }} className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all duration-300 ${activeTab === 'attendance' ? 'bg-red-600 text-white shadow-md' : 'text-neutral-600 hover:text-neutral-900 hover:bg-white'}`}>
            🕒 Daily Attendance
          </button>
          <button onClick={() => { setUpdateMemberSearch(''); setSelectedUpdateMember(null); setUpdateMessage(''); setActiveTab('updateMember'); }} className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all duration-300 ${activeTab === 'updateMember' ? 'bg-red-600 text-white shadow-md' : 'text-neutral-600 hover:text-neutral-900 hover:bg-white'}`}>
            ✏️ Update Member
          </button>
        </nav>

        <div className="hidden lg:flex items-center gap-2 bg-emerald-50 px-3.5 py-1.5 rounded-full border border-emerald-200 shadow-xs">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span className="text-xs text-emerald-800 font-bold">Cloud Sync Live</span>
        </div>
        <button type="button" onClick={handleAdminLogout} className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-red-700 transition hover:bg-red-600 hover:text-white">
          Logout
        </button>
      </header>

      {/* MAIN CONTAINER */}
      <div className="hf-main-shell flex-1 flex relative z-10 max-w-7xl w-full mx-auto print:block print:max-w-none">

        {/* LEFT HOVER QUICK FILTERS */}
        {activeTab === 'members' && (
          <aside 
            onMouseEnter={() => setIsHoveredFilter(true)}
            onMouseLeave={() => setIsHoveredFilter(false)}
            className="hidden lg:flex flex-col w-20 hover:w-72 transition-all duration-300 bg-white border-r border-slate-200 shadow-sm relative group overflow-hidden py-6 px-3 print:hidden"
          >
            <div className="flex items-center gap-3 text-red-600 font-bold px-1 mb-4">
              <span className="text-xl">⚡</span>
              <span className={`text-xs uppercase tracking-wider font-black transition-opacity ${isHoveredFilter ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>Quick Filters</span>
            </div>

            <div className={`mb-4 transition-opacity ${isHoveredFilter ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
              <input 
                type="text" 
                placeholder="Filter search..." 
                value={filterSearchQuery} 
                onChange={e => setFilterSearchQuery(e.target.value)} 
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-600"
              />
            </div>

            <div className="space-y-1.5 flex flex-col">
              {['All Members', 'Active Members', 'Inactive Members', 'Pending Fees', 'Absent Mem List', 'By Package End Date'].map(f => (
                <button key={f} onClick={() => setSelectedFilter(f)} className={`w-full text-left px-3 py-3 rounded-xl text-xs font-bold transition-all flex items-center gap-3 whitespace-nowrap overflow-hidden ${selectedFilter === f ? 'bg-red-600 text-white shadow-md shadow-red-600/20' : 'text-neutral-600 hover:bg-slate-100'}`}>
                  <span>🔸</span>
                  <span className={`transition-opacity ${isHoveredFilter ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>{f}</span>
                </button>
              ))}
            </div>
          </aside>
        )}

        <main className="hf-page-content flex-1 p-6 md:p-8 print:p-0">
          {dataError && (
            <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
              {dataError}
            </div>
          )}
          {/* MEMBER DIRECTORY */}
{activeTab === 'newRegistrations' && (
  <section className="mx-auto w-full max-w-6xl space-y-6">
    <div>
      <h2 className="text-2xl font-black text-neutral-900">New Member Registrations</h2>
      <p className="mt-1 text-sm text-neutral-500">Member accounts created through the public registration form appear here automatically.</p>
    </div>
    {newRegistrations.length === 0 ? (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-neutral-500">No member registrations have been received yet.</div>
    ) : (
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="bg-slate-100 text-xs uppercase text-neutral-600"><tr><th className="p-4">Name</th><th className="p-4">Email</th><th className="p-4">Contact</th><th className="p-4">Account Status</th><th className="p-4">Action</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {newRegistrations.map((registration) => {
              const linkedMember = members.find((item) => item.userId === registration.id);
              return (
                <tr key={registration.id} className="hover:bg-slate-50">
                  <td className="p-4 font-semibold">{[registration.firstName, registration.middleName, registration.lastName].filter(Boolean).join(' ') || '—'}</td>
                  <td className="p-4">{registration.email || '—'}</td>
                  <td className="p-4">{registration.contactNo || '—'}</td>
                  <td className="p-4"><span className={`rounded-full px-3 py-1 text-xs font-bold ${linkedMember ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{linkedMember ? `Linked · ${linkedMember.memberId}` : 'Awaiting Membership'}</span></td>
                  <td className="p-4"><div className="flex flex-wrap gap-2">
                    {!linkedMember && <><button type="button" onClick={() => handlePrepareMembership(registration)} className="rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700">Create Membership</button><button type="button" onClick={() => void handleLinkExistingMembership(registration)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold hover:bg-slate-100">Link Existing</button></>}
                    {linkedMember && <span className="text-xs font-semibold text-emerald-700">Membership connected</span>}
                  </div></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    )}
    <p className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-xs leading-6 text-blue-800">Registration details are read from the users collection. Creating or linking a membership does not create another login account. Admin review and membership activation are still required.</p>
  </section>
)}

{activeTab === "members" && (
  <section className="hf-directory-page w-full space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="text-2xl font-black text-neutral-900">
          Member Directory
        </h2>
        <p className="mt-1 text-sm text-neutral-500">
          Search members, review fees, and manage attendance.
        </p>
      </div>

      <button
        type="button"
        onClick={() => void fetchData()}
        className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700"
      >
        Refresh Members
      </button>
    </div>

    {/* Search fields */}
    <div className="hf-filter-panel grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-3">
      <input
        type="text"
        placeholder="Search Member ID"
        value={searchMemberId}
        onChange={(e) => setSearchMemberId(e.target.value)}
        className="w-full rounded-xl border border-slate-300 p-3 text-sm"
      />

      <input
        type="text"
        placeholder="Search Member Name"
        value={searchMemberName}
        onChange={(e) => setSearchMemberName(e.target.value)}
        className="w-full rounded-xl border border-slate-300 p-3 text-sm"
      />

      <input
        type="text"
        placeholder="Search Contact Number"
        value={searchContactNo}
        onChange={(e) => setSearchContactNo(e.target.value)}
        className="w-full rounded-xl border border-slate-300 p-3 text-sm"
      />

      <div className="md:col-span-3">
        <label className="mb-2 block text-xs font-bold text-neutral-600">
          Filter members
        </label>

        <select
          value={selectedFilter}
          onChange={(e) => setSelectedFilter(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm"
        >
          <option value="All Members">All Members</option>
          <option value="Active Members">Active Members</option>
          <option value="Inactive Members">Inactive Members</option>
          <option value="Pending Fees">Pending Fees</option>
          <option value="Absent Mem List">Absent Members</option>
          <option value="By Package End Date">By Package End Date</option>
        </select>
      </div>

      <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-neutral-600">
          Matching members: <strong>{filteredMembers.length}</strong>
        </p>

        <button
          type="button"
          onClick={() => {
            setSearchMemberId("");
            setSearchMemberName("");
            setSearchContactNo("");
            setFilterSearchQuery("");
            setSelectedFilter("All Members");
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50"
        >
          Clear Filters
        </button>
      </div>
    </div>

    {/* Directory table */}
    <div className="hf-directory-table overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
      {loading ? (
        <p className="p-8 text-center text-sm text-neutral-500">
          Loading members from Firebase...
        </p>
      ) : filteredMembers.length === 0 ? (
        <div className="p-10 text-center">
          <p className="font-bold text-neutral-800">
            {members.length === 0
              ? "No member records were loaded."
              : "No members match your filters."}
          </p>
          <p className="mt-2 text-sm text-neutral-500">
            {members.length === 0
              ? "Check your Firebase members collection and the browser console."
              : "Try clearing the search fields or selecting All Members."}
          </p>
        </div>
      ) : (
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="bg-slate-100 text-xs uppercase text-neutral-600">
            <tr>
              <th className="p-4">Member ID</th>
              <th className="p-4">Name</th>
              <th className="p-4">Contact</th>
              <th className="p-4">Joining Date</th>
              <th className="p-4">Package End</th>
              <th className="p-4">Pending Fees</th>
              <th className="p-4">Profile</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {filteredMembers.map((member) => (
              <tr key={member.id} className="hover:bg-slate-50">
                <td className="p-4 font-bold text-red-600">
                  {member.memberId || "—"}
                </td>
                <td className="p-4 font-semibold">
                  {[member.firstName, member.middleName, member.lastName]
                    .filter(Boolean)
                    .join(" ") || "—"}
                </td>
                <td className="p-4">{member.contactNo || "—"}</td>
                <td className="p-4">{member.joiningDate || "—"}</td>
                <td className="p-4">{member.endDate || "—"}</td>
                <td className="p-4 font-semibold">
                  ₹{(Number(member.pendingFees) || 0).toLocaleString("en-IN")}
                </td>
                <td className="p-4">
                  <button
                    type="button"
                    onClick={() => setSelectedMemberDetail(member)}
                    className="rounded-lg bg-neutral-900 px-3 py-2 text-xs font-bold text-white hover:bg-red-600"
                  >
                    View Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  </section>
)}


          {/* DAILY ATTENDANCE: separate member lookup and check-in/out workflow */}
          {activeTab === 'attendance' && (
            <section className="mx-auto w-full max-w-5xl space-y-6">
              <div>
                <h2 className="text-2xl font-black text-neutral-900">Daily Attendance</h2>
                <p className="mt-1 text-sm text-neutral-500">Enter one or more member details. Matching records are fetched from the live member list.</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <label className="block text-sm font-bold text-neutral-700">Member ID
                    <input value={attendanceMemberIdSearch} onChange={e => setAttendanceMemberIdSearch(e.target.value)} placeholder="Enter member ID" className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100" />
                  </label>
                  <label className="block text-sm font-bold text-neutral-700">Member Name
                    <input value={attendanceMemberNameSearch} onChange={e => setAttendanceMemberNameSearch(e.target.value)} placeholder="First Name Middle Name Last Name" className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100" />
                  </label>
                  <label className="block text-sm font-bold text-neutral-700">Contact No.
                    <input value={attendanceContactSearch} onChange={e => setAttendanceContactSearch(e.target.value)} placeholder="Enter contact number" inputMode="tel" className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100" />
                  </label>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-neutral-500">{attendanceMatches.length} matching member(s)</p>
                  <button type="button" onClick={() => { setAttendanceMemberIdSearch(''); setAttendanceMemberNameSearch(''); setAttendanceContactSearch(''); setAttendanceMember(null); }} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold hover:bg-slate-50">Clear Fields</button>
                </div>
                {(attendanceMemberIdSearch.trim() || attendanceMemberNameSearch.trim() || attendanceContactSearch.trim()) && (
                  <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
                    {attendanceMatches.length === 0 ? <p className="p-5 text-sm text-neutral-500">No member matched all the entered details. Check the ID, name, or phone number.</p> : (
                      <table className="w-full min-w-[650px] text-left text-sm">
                        <thead className="bg-slate-100 text-xs uppercase text-neutral-600"><tr><th className="p-3">Member ID</th><th className="p-3">Name</th><th className="p-3">Contact</th><th className="p-3">In-Time</th><th className="p-3">Out-Time</th><th className="p-3">Action</th></tr></thead>
                        <tbody className="divide-y divide-slate-100">{attendanceMatches.map(m => <tr key={m.id}><td className="p-3 font-bold text-red-600">{m.memberId || '—'}</td><td className="p-3">{[m.firstName,m.middleName,m.lastName].filter(Boolean).join(' ')}</td><td className="p-3">{m.contactNo || '—'}</td><td className="p-3">{m.inTime || 'Not Checked In'}</td><td className="p-3">{m.outTime || '—'}</td><td className="p-3"><button type="button" onClick={() => setAttendanceMember(m)} className="rounded-lg bg-neutral-900 px-3 py-2 text-xs font-bold text-white hover:bg-red-600">Open Attendance</button></td></tr>)}</tbody>
                      </table>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* UPDATE MEMBER: load the saved Firebase record before editing */}
          {activeTab === 'updateMember' && (
            <section className="mx-auto w-full max-w-5xl space-y-6">
              <div>
                <h2 className="text-2xl font-black text-neutral-900">Update Member Information</h2>
                <p className="mt-1 text-sm text-neutral-500">Find an existing member first. Changes are saved to that member's Firebase document.</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <label className="mb-2 block text-sm font-bold text-neutral-700">Search Member ID, Name, or Contact Number</label>
                <input value={updateMemberSearch} onChange={e => { setUpdateMemberSearch(e.target.value); setSelectedUpdateMember(null); setUpdateMessage(''); }} placeholder="Enter member ID, name, or contact number" className="w-full rounded-xl border border-slate-300 p-3 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100" />
                {updateMemberSearch.trim() && !selectedUpdateMember && <div className="mt-3 max-h-60 overflow-y-auto rounded-xl border border-slate-200">{updateMemberMatches.length === 0 ? <p className="p-4 text-sm text-neutral-500">No matching member found.</p> : updateMemberMatches.map(m => <button type="button" key={m.id} onClick={() => { setSelectedUpdateMember({ ...m }); setUpdatePhotoPreview(''); setUpdatePhotoFile(null); setUpdateMessage(''); }} className="flex w-full flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-3 text-left last:border-b-0 hover:bg-slate-50"><span><strong className="text-red-600">{m.memberId}</strong> · {[m.firstName,m.middleName,m.lastName].filter(Boolean).join(' ')}</span><span className="text-xs text-neutral-500">{m.contactNo}</span><span className="text-xs font-bold text-red-600">Load record →</span></button>)}</div>}
              </div>
              {updateMessage && <p role="status" className={`rounded-xl p-3 text-sm font-semibold ${updateMessage.startsWith('Could not') ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{updateMessage}</p>}
              {selectedUpdateMember && (
                <form onSubmit={handleUpdateMemberSubmit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
                  <div className="space-y-6">
                    <section className="rounded-2xl border border-neutral-900/70 bg-slate-50/50 p-4 md:p-5">
                      <h3 className="mb-4 text-sm font-black uppercase tracking-wide text-neutral-800">Update Member Information</h3>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <label className="block text-sm font-semibold text-neutral-700 lg:col-span-2">Member Name
                          <input value={[selectedUpdateMember.firstName, selectedUpdateMember.middleName, selectedUpdateMember.lastName].filter(Boolean).join(' ')} readOnly className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-100 p-3 font-normal text-neutral-600" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Member ID *
                          <input name="memberId" value={selectedUpdateMember.memberId || ''} onChange={handleUpdateMemberChange} required className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Contact No. *
                          <input name="contactNo" value={selectedUpdateMember.contactNo || ''} onChange={handleUpdateMemberChange} required inputMode="tel" className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Date of Birth
                          <input name="dateOfBirth" type="date" value={toDateInputValue(selectedUpdateMember.dateOfBirth)} onChange={handleUpdateMemberChange} className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Joining Date *
                          <input name="joiningDate" type="date" value={toDateInputValue(selectedUpdateMember.joiningDate)} onChange={handleUpdateMemberChange} required className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                        <label className="flex items-center gap-3 rounded-xl border border-slate-300 bg-white p-3 text-sm font-semibold text-neutral-700">
                          <input name="membershipTransformation" type="checkbox" checked={Boolean(selectedUpdateMember.membershipTransformation)} onChange={handleUpdateMemberChange} className="h-4 w-4 accent-red-600" />
                          Membership Transformation?
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">First Name *
                          <input name="firstName" value={selectedUpdateMember.firstName || ''} onChange={handleUpdateMemberChange} required className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Middle Name
                          <input name="middleName" value={selectedUpdateMember.middleName || ''} onChange={handleUpdateMemberChange} className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Last Name *
                          <input name="lastName" value={selectedUpdateMember.lastName || ''} onChange={handleUpdateMemberChange} required className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Gender *
                          <select name="gender" value={selectedUpdateMember.gender || ''} onChange={handleUpdateMemberChange} required className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal"><option value="">Select Gender</option><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option></select>
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Age
                          <input name="age" type="number" min="0" value={selectedUpdateMember.age || ''} onChange={handleUpdateMemberChange} className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Marital Status
                          <select name="maritalStatus" value={selectedUpdateMember.maritalStatus || ''} onChange={handleUpdateMemberChange} className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal"><option value="">Select Marital Status</option><option value="Single">Single</option><option value="Married">Married</option><option value="Other">Other</option></select>
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Take A Picture / Choose File
                          <input type="file" accept="image/jpeg,image/png,image/webp" capture="user" onChange={e => { const file = e.target.files?.[0]; if (!file) return; if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) { window.alert('Choose a JPEG, PNG, or WebP image smaller than 5 MB.'); e.target.value = ''; return; } setUpdatePhotoFile(file); const reader = new FileReader(); reader.onload = () => setUpdatePhotoPreview(String(reader.result || '')); reader.readAsDataURL(file); }} className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2 text-sm font-normal" />
                          <span className="mt-1 block text-xs font-normal text-neutral-500">The selected photo will be uploaded securely to Cloudinary when you save this member.</span>
                        </label>
                        <div className="flex items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-2">
                          {(updatePhotoPreview || selectedUpdateMember.photoUrl) ? <img src={updatePhotoPreview || selectedUpdateMember.photoUrl || ''} alt="Member photo preview" className="h-24 w-24 rounded-xl object-cover" /> : <span className="text-sm text-neutral-400">Photo preview</span>}
                        </div>
                        <label className="block text-sm font-semibold text-neutral-700 lg:col-span-2">Existing Photo URL
                          <input name="photoUrl" value={selectedUpdateMember.photoUrl || ''} onChange={handleUpdateMemberChange} placeholder="Existing member photo URL" className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                      </div>
                    </section>

                    <section className="rounded-2xl border border-neutral-900/70 bg-slate-50/50 p-4 md:p-5">
                      <h3 className="mb-4 text-sm font-black uppercase tracking-wide text-neutral-800">Contact Details</h3>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <label className="block text-sm font-semibold text-neutral-700 lg:col-span-2">Residential Address
                          <input name="address" value={selectedUpdateMember.address || ''} onChange={handleUpdateMemberChange} className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Alternate Contact No.
                          <input name="alternateContact" value={selectedUpdateMember.alternateContact || ''} onChange={handleUpdateMemberChange} inputMode="tel" className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">E-Mail Id
                          <input name="email" type="email" value={selectedUpdateMember.email || ''} onChange={handleUpdateMemberChange} className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Personal Trainer
                          <select name="personalTrainer" value={selectedUpdateMember.personalTrainer || ''} onChange={handleUpdateMemberChange} className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal"><option value="">Select PT</option>{trainers.map(t => <option key={t.id} value={`${t.firstName} ${t.middleName || ''} ${t.lastName}`.trim()}>{`${t.firstName} ${t.middleName || ''} ${t.lastName}`.trim()}</option>)}</select>
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Aadhaar No.
                          <input name="aadharNo" value={selectedUpdateMember.aadharNo || ''} onChange={handleUpdateMemberChange} className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                      </div>
                    </section>

                    <section className="rounded-2xl border border-neutral-900/70 bg-slate-50/50 p-4 md:p-5">
                      <h3 className="mb-4 text-sm font-black uppercase tracking-wide text-neutral-800">Membership & Fees</h3>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <label className="block text-sm font-semibold text-neutral-700">Package End Date
                          <input name="endDate" type="date" value={toDateInputValue(selectedUpdateMember.endDate)} onChange={handleUpdateMemberChange} className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Height
                          <input name="height" value={selectedUpdateMember.height || ''} onChange={handleUpdateMemberChange} className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Weight
                          <input name="weight" value={selectedUpdateMember.weight || ''} onChange={handleUpdateMemberChange} className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Total Fees
                          <input name="totalFees" type="number" min="0" value={String(selectedUpdateMember.totalFees ?? '')} onChange={handleUpdateMemberChange} className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Paid Fees
                          <input name="paidFees" type="number" min="0" value={String(selectedUpdateMember.paidFees ?? '')} onChange={handleUpdateMemberChange} className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                        <label className="block text-sm font-semibold text-neutral-700">Pending Fees
                          <input name="pendingFees" type="number" min="0" value={String(selectedUpdateMember.pendingFees ?? '')} onChange={handleUpdateMemberChange} className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" />
                        </label>
                      </div>
                    </section>
                  </div>
                  <div className="flex flex-wrap gap-3"><button type="submit" disabled={submitting} className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60">{submitting ? 'Saving…' : 'Save Member Changes'}</button><button type="button" onClick={() => { setSelectedUpdateMember(null); setUpdatePhotoPreview(''); setUpdateMemberSearch(''); setUpdateMessage(''); }} className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-bold hover:bg-slate-50">Cancel</button></div>
                </form>
              )}
            </section>
          )}

          {/* DASHBOARD OVERVIEW */}
{activeTab === 'dashboard' && (
  <div className="space-y-8 animate-dashboard-in">

    {/* Welcome banner */}
    <section className="relative overflow-hidden rounded-3xl
      bg-gradient-to-br from-neutral-950 via-neutral-900 to-red-950
      p-7 md:p-10 text-white shadow-2xl">

      <div className="absolute -right-12 -top-16 h-64 w-64
        rounded-full bg-red-600/20 blur-3xl" />

      <div className="relative z-10">
        <span className="text-xs font-bold uppercase tracking-[0.3em]
          text-red-400">
          HARDCORE FITNESS
        </span>

        <h2 className="mt-4 text-3xl md:text-4xl font-black
          tracking-tight">
          Welcome to your command center.
        </h2>

        <p className="mt-3 max-w-xl text-sm leading-6 text-neutral-300">
          Manage memberships, monitor payments, track attendance,
          and grow your fitness business from one place.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            onClick={() => setActiveTab('register')}
            className="rounded-xl bg-red-600 px-5 py-3 text-xs
              font-black uppercase tracking-wider
              transition-all duration-300 hover:bg-red-500
              hover:-translate-y-1 hover:shadow-lg hover:shadow-red-600/30"
          >
            + Register Member
          </button>

          <button
            onClick={() => setActiveTab('payment')}
            className="rounded-xl border border-white/20
              bg-white/10 px-5 py-3 text-xs font-bold
              uppercase tracking-wider backdrop-blur-md
              transition-all duration-300 hover:bg-white/20"
          >
            Make Payment →
          </button>
        </div>
      </div>
    </section>

    {/* Statistics cards */}
    <section>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-black text-neutral-900">
            Business Overview
          </h3>
          <p className="mt-1 text-sm text-neutral-500">
            A live summary of your member records.
          </p>
        </div>

        <button
          onClick={() => fetchData()}
          className="rounded-xl border border-slate-200 bg-white
            px-4 py-2 text-xs font-bold text-neutral-700
            transition hover:border-red-500 hover:text-red-600"
        >
          ↻ Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <div className="dashboard-card border-t-4 border-t-red-600">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-neutral-500">
              Total Members
            </span>
            <span className="rounded-xl bg-red-50 p-3 text-xl">👥</span>
          </div>
          <p className="mt-5 text-4xl font-black text-neutral-900">
            {loading ? '—' : members.length}
          </p>
          <p className="mt-2 text-xs text-neutral-500">
            Registered members
          </p>
        </div>

        <div className="dashboard-card border-t-4 border-t-emerald-500">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-neutral-500">
              Active Members
            </span>
            <span className="rounded-xl bg-emerald-50 p-3 text-xl">✓</span>
          </div>
          <p className="mt-5 text-4xl font-black text-neutral-900">
            {loading ? '—' : activeMembersCount}
          </p>
          <p className="mt-2 text-xs text-emerald-600">
            No pending fees, valid membership
          </p>
        </div>

        <div className="dashboard-card border-t-4 border-t-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-neutral-500">
              Pending Payments
            </span>
            <span className="rounded-xl bg-amber-50 p-3 text-xl">₹</span>
          </div>
          <p className="mt-5 text-4xl font-black text-neutral-900">
            {loading ? '—' : pendingMembersCount}
          </p>
          <p className="mt-2 text-xs text-neutral-500">
            Members with outstanding fees
          </p>
        </div>

        <div className="dashboard-card border-t-4 border-t-violet-500">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-neutral-500">
              Fees Outstanding
            </span>
            <span className="rounded-xl bg-violet-50 p-3 text-xl">₹</span>
          </div>
          <p className="mt-5 text-3xl font-black text-neutral-900">
            {loading
              ? '—'
              : `₹${totalPendingFees.toLocaleString('en-IN')}`}
          </p>
          <p className="mt-2 text-xs text-neutral-500">
            Total pending member fees
          </p>
        </div>

      </div>
    </section>

    {/* Quick actions */}
    <section>
      <h3 className="mb-4 text-lg font-black text-neutral-900">
        Quick Actions
      </h3>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {[
          {
            title: 'Member Directory',
            description: 'Search profiles and attendance',
            icon: '👥',
            tab: 'members' as const,
          },
          {
            title: 'New Registration',
            description: 'Add a new gym member',
            icon: '➕',
            tab: 'register' as const,
          },
          {
            title: 'Personal Trainers',
            description: 'Manage your training team',
            icon: '🏋️',
            tab: 'trainer' as const,
          },
          {
            title: 'Enquiries',
            description: 'Follow up with prospects',
            icon: '📋',
            tab: 'enquiry' as const,
          },
        ].map(action => (
          <button
            key={action.tab}
            onClick={() => setActiveTab(action.tab)}
            className="group rounded-2xl border border-slate-200
              bg-white p-5 text-left shadow-sm
              transition-all duration-300
              hover:-translate-y-1 hover:border-red-300
              hover:shadow-xl hover:shadow-red-950/5"
          >
            <span className="flex h-12 w-12 items-center
              justify-center rounded-2xl bg-red-50 text-2xl
              transition-transform duration-300
              group-hover:scale-110">
              {action.icon}
            </span>

            <h4 className="mt-4 font-black text-neutral-900
              transition-colors group-hover:text-red-600">
              {action.title}
            </h4>

            <p className="mt-2 text-xs leading-5 text-neutral-500">
              {action.description}
            </p>

            <span className="mt-4 inline-block text-xs
              font-bold text-red-600">
              Open section →
            </span>
          </button>
        ))}

      </div>
    </section>

    {/* Recent members */}
    <section className="rounded-3xl border border-slate-200
      bg-white p-6 shadow-sm">

      <div className="mb-5 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-black text-neutral-900">
            Member Snapshot
          </h3>
          <p className="mt-1 text-sm text-neutral-500">
            Recently retrieved member records
          </p>
        </div>

        <button
          onClick={() => setActiveTab('members')}
          className="text-xs font-bold text-red-600 hover:text-red-800"
        >
          View directory →
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(n => (
            <div
              key={n}
              className="h-14 animate-pulse rounded-xl bg-slate-100"
            />
          ))}
        </div>
      ) : members.length === 0 ? (
        <p className="rounded-xl bg-slate-50 p-6 text-center
          text-sm text-neutral-500">
          No members registered yet. Add your first member to get started.
        </p>
      ) : (
        <div className="space-y-3">
          {members.slice(-5).reverse().map(member => (
            <button
              key={member.id}
              onClick={() => {
                setSelectedMemberDetail(member);
                setActiveTab('members');
              }}
              className="flex w-full items-center gap-3 rounded-xl
                border border-transparent p-3 text-left
                transition hover:border-slate-200 hover:bg-slate-50"
            >
              <div className="flex h-11 w-11 shrink-0 items-center
                justify-center overflow-hidden rounded-xl bg-red-50
                font-black text-red-600">
                {member.photoUrl ? (
                  <img
                    src={member.photoUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  member.firstName?.charAt(0)?.toUpperCase() || '?'
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-neutral-900">
                  {member.firstName} {member.lastName}
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  {member.memberId} · {member.contactNo}
                </p>
              </div>

              <span className={`rounded-full px-3 py-1 text-[10px]
                font-bold ${
                  Number(member.pendingFees) > 0
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-emerald-50 text-emerald-700'
                }`}>
                {Number(member.pendingFees) > 0
                  ? 'Fees Due'
                  : 'Paid'}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>

  </div>
)}


              {/* DAILY ATTENDANCE MODAL: marking exists only in this section */}
              {attendanceMember && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="attendance-modal-title">
                  <div className="w-full max-w-3xl space-y-6 rounded-3xl bg-white p-6 shadow-2xl md:p-8">
                    <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4"><div><h2 id="attendance-modal-title" className="text-lg font-black uppercase text-neutral-900">Daily Attendance</h2><p className="mt-1 text-sm text-neutral-500">Confirm the member before recording attendance.</p></div><button type="button" onClick={() => setAttendanceMember(null)} className="rounded-full bg-slate-100 px-3 py-2 font-bold hover:bg-slate-200" aria-label="Close attendance window">✕</button></div>
                    <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-2">
                      <div><p className="text-xs font-bold uppercase text-neutral-400">Member ID</p><p className="mt-1 font-black text-red-600">{attendanceMember.memberId || '—'}</p></div>
                      <div><p className="text-xs font-bold uppercase text-neutral-400">Member Name</p><p className="mt-1 font-bold">{[attendanceMember.firstName,attendanceMember.middleName,attendanceMember.lastName].filter(Boolean).join(' ')}</p></div>
                      <div><p className="text-xs font-bold uppercase text-neutral-400">Contact Number</p><p className="mt-1">{attendanceMember.contactNo || '—'}</p></div>
                      <div><p className="text-xs font-bold uppercase text-neutral-400">Gender / Date of Birth</p><p className="mt-1">{attendanceMember.gender || '—'} / {attendanceMember.dateOfBirth || '—'}</p></div>
                    </div>
                    <div className="rounded-2xl bg-neutral-950 p-5 text-white"><p className="text-xs font-bold uppercase tracking-wider text-red-400">Today's attendance status</p><div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2"><p>In-Time <strong className="ml-2 text-emerald-400">{attendanceMember.inTime || 'Not Checked In'}</strong></p><p>Out-Time <strong className="ml-2 text-amber-400">{attendanceMember.outTime || 'Not Checked Out'}</strong></p></div><p className="mt-2 text-xs text-neutral-400">Last attendance date: {attendanceMember.lastAttendanceDate || 'No attendance recorded'}</p></div>
                    <div className="flex flex-wrap gap-3"><button type="button" onClick={async () => { const saved = await handleLogAttendanceModal(attendanceMember.id, 'IN'); if (saved) setAttendanceMember(prev => prev ? { ...prev, inTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), lastAttendanceDate: new Date().toISOString().split('T')[0] } : null); }} className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-black text-white hover:bg-emerald-700">Mark Check-In</button><button type="button" onClick={async () => { const saved = await handleLogAttendanceModal(attendanceMember.id, 'OUT'); if (saved) setAttendanceMember(prev => prev ? { ...prev, outTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) } : null); }} className="rounded-xl bg-amber-600 px-5 py-3 text-sm font-black text-white hover:bg-amber-700">Mark Check-Out</button><button type="button" onClick={() => setAttendanceMember(null)} className="ml-auto rounded-xl border border-slate-300 px-5 py-3 text-sm font-bold hover:bg-slate-50">Close</button></div>
                  </div>
                </div>
              )}

              {/* DETAILED LEDGER MODAL */}
              {selectedMemberDetail && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 print:static print:bg-white print:p-0">
                  <div className="bg-white rounded-3xl max-w-4xl w-full p-6 md:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto print:max-h-none print:shadow-none print:w-full">
                    <div className="flex justify-between items-start border-b pb-4 print:hidden">
                      <h2 className="text-sm font-black uppercase text-red-600 tracking-wider">Search Members Details & Attendance Control</h2>
                      <button onClick={() => setSelectedMemberDetail(null)} className="bg-slate-100 hover:bg-slate-200 w-8 h-8 rounded-full font-bold transition">✕</button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-6 gap-4 bg-slate-50 p-5 rounded-3xl border border-slate-200 items-center">
                      <div><span className="text-[10px] font-bold text-neutral-400 uppercase">MemberId No.</span><p className="font-black text-red-600 text-sm">{selectedMemberDetail.memberId}</p></div>
                      <div className="md:col-span-2"><span className="text-[10px] font-bold text-neutral-400 uppercase">Member Name</span><p className="font-black text-neutral-900 text-sm uppercase">{selectedMemberDetail.firstName} {selectedMemberDetail.middleName || ''} {selectedMemberDetail.lastName}</p></div>
                      <div><span className="text-[10px] font-bold text-neutral-400 uppercase">Contact No.</span><p className="font-bold text-neutral-800 text-sm">{selectedMemberDetail.contactNo}</p></div>
                      <div><span className="text-[10px] font-bold text-neutral-400 uppercase">Gender</span><p className="font-medium text-neutral-800 text-xs">{selectedMemberDetail.gender}</p></div>
                      <div><span className="text-[10px] font-bold text-neutral-400 uppercase">Date of Birth</span><p className="font-medium text-neutral-800 text-xs">{selectedMemberDetail.dateOfBirth || '---'}</p></div>
                      <div><span className="text-[10px] font-bold text-neutral-400 uppercase">Age</span><p className="font-medium text-neutral-800 text-xs">{selectedMemberDetail.age || '25'}</p></div>
                      <div className="w-16 h-20 bg-slate-200 rounded-2xl overflow-hidden flex items-center justify-center md:col-start-6 shadow-xs">
                        {selectedMemberDetail.photoUrl ? <img src={selectedMemberDetail.photoUrl} alt="Photo" className="w-full h-full object-cover" /> : <span className="text-[9px]">Photo</span>}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-neutral-700">Attendance Information</h3>
                      <p className="text-sm font-semibold">In-Time: <span className="text-emerald-700">{selectedMemberDetail.inTime || 'Not Checked In'}</span> <span className="px-2 text-neutral-300">|</span> Out-Time: <span className="text-amber-700">{selectedMemberDetail.outTime || '---'}</span></p>
                      <p className="mt-1 text-xs text-neutral-500">Last attendance date: {selectedMemberDetail.lastAttendanceDate || 'No attendance recorded'}</p>
                    </div>

                    <div>
                      <h3 className="font-bold text-xs uppercase tracking-wider text-neutral-700 mb-2">Billing Details</h3>
                      <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-100 text-neutral-700 uppercase font-bold text-[10px] border-b">
                            <tr>
                              <th className="p-3">Receipt Date</th>
                              <th className="p-3">Receipt No.</th>
                              <th className="p-3">Ledger Name</th>
                              <th className="p-3">Package Month</th>
                              <th className="p-3">Start Date</th>
                              <th className="p-3">End Date</th>
                              <th className="p-3">Due Date</th>
                              <th className="p-3">Fees Status</th>
                              <th className="p-3">Paid Fees</th>
                              <th className="p-3">Pending Fees</th>
                              <th className="p-3">Package Fees</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            <tr>
                              <td className="p-3">{selectedMemberDetail.joiningDate}</td>
                              <td className="p-3 font-bold">4381</td>
                              <td className="p-3">Gym</td>
                              <td className="p-3">1</td>
                              <td className="p-3">{selectedMemberDetail.joiningDate}</td>
                              <td className="p-3">{selectedMemberDetail.endDate}</td>
                              <td className="p-3">{selectedMemberDetail.endDate}</td>
                              <td className="p-3 text-emerald-600 font-bold">Complete</td>
                              <td className="p-3">₹{selectedMemberDetail.paidFees}</td>
                              <td className="p-3 text-red-600">₹{selectedMemberDetail.pendingFees}</td>
                              <td className="p-3 font-bold">₹{selectedMemberDetail.totalFees}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="flex gap-4 print:hidden">
                      <button onClick={() => window.print()} className="flex-1 bg-neutral-900 hover:bg-black text-white font-bold uppercase py-3 rounded-xl text-xs transition">Print / Download Ledger</button>
                      <button onClick={() => setSelectedMemberDetail(null)} className="flex-1 bg-slate-200 hover:bg-slate-300 text-neutral-800 font-bold uppercase py-3 rounded-xl text-xs transition">Close Profile</button>
                    </div>
                  </div>
                </div>
              )}

          {/* TAB 2: MEMBER REGISTRATION */}
          {activeTab === 'register' && (
            <div className="hf-form-card bg-white rounded-3xl shadow-sm border border-slate-200 p-6 md:p-8 max-w-4xl mx-auto">
              <h2 className="text-lg font-black uppercase tracking-wider text-neutral-900 mb-6 border-b pb-3">New Member Registration</h2>
              {selectedRegistrationUid && <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-blue-800">You are assigning a membership to an existing registered account. The Firebase account will be linked automatically when you save this form.</div>}
              
              <div className="mb-6 bg-slate-50 border border-slate-200 p-4 rounded-2xl flex flex-col md:flex-row gap-3 items-center justify-between">
                <div className="flex items-center gap-2 flex-1 w-full">
                  <span className="text-xs font-bold text-neutral-700 whitespace-nowrap">Already Enquired?</span>
                  <input type="text" placeholder="Enter Enquiry Phone No..." value={enquiryPhoneSearch} onChange={e => setEnquiryPhoneSearch(e.target.value)} className="bg-white border rounded-xl px-3.5 py-2 text-xs flex-1 focus:outline-none focus:border-red-600" />
                </div>
                <button type="button" onClick={handleFetchEnquiryData} className="bg-neutral-900 hover:bg-black text-white px-5 py-2 rounded-xl text-xs font-bold uppercase transition">Fetch Enquiry Data</button>
              </div>

              {enquiryFoundMsg && <div className="mb-4 bg-emerald-50 text-emerald-700 p-3 rounded-xl text-xs font-bold">{enquiryFoundMsg}</div>}
              {successMsg && <div className="mb-4 bg-emerald-50 text-emerald-700 p-3 rounded-xl text-xs font-bold">{successMsg}</div>}

              <form onSubmit={handleRegisterSubmit} className="space-y-6 text-sm">
                <div className="border rounded-3xl p-6 bg-slate-50/50 space-y-4">
                  <h3 className="font-bold text-red-600 uppercase text-xs tracking-wider">Member Information</h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div><label className="block text-xs font-semibold mb-1">Member Id *</label><input type="text" name="memberId" value={regData.memberId} onChange={handleRegChange} required className="w-full bg-white border-2 border-red-500 rounded-xl p-3 font-bold" /></div>
                    <div><label className="block text-xs font-semibold mb-1">Joining Date *</label><input type="date" name="joiningDate" value={regData.joiningDate} onChange={handleRegChange} required className="w-full bg-white border rounded-xl p-3" /></div>
                    <div><label className="block text-xs font-semibold mb-1">Package End Date *</label><input type="date" name="endDate" value={regData.endDate} onChange={handleRegChange} required className="w-full bg-white border rounded-xl p-3" /></div>
                    <div className="border-2 border-dashed rounded-2xl flex flex-col items-center justify-center p-2 text-center bg-white relative overflow-hidden">
                      {regData.photoUrl ? <img src={regData.photoUrl} alt="Preview" className="absolute inset-0 w-full h-full object-cover" /> : <><span className="text-[10px] text-neutral-500 font-bold mb-1">Take A Picture</span><input type="file" accept="image/*" onChange={handlePhotoUpload} className="text-[10px] w-full cursor-pointer opacity-70" /></>}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div><label className="block text-xs font-semibold mb-1">First Name *</label><input type="text" name="firstName" value={regData.firstName} onChange={handleRegChange} required placeholder="First Name" className="w-full bg-white border rounded-xl p-3" /></div>
                    <div><label className="block text-xs font-semibold mb-1">Middle Name</label><input type="text" name="middleName" value={regData.middleName} onChange={handleRegChange} placeholder="Middle Name" className="w-full bg-white border rounded-xl p-3" /></div>
                    <div><label className="block text-xs font-semibold mb-1">Last Name *</label><input type="text" name="lastName" value={regData.lastName} onChange={handleRegChange} required placeholder="Last Name" className="w-full bg-white border rounded-xl p-3" /></div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div><label className="block text-xs font-semibold mb-1">Gender *</label><select name="gender" value={regData.gender} onChange={handleRegChange} className="w-full bg-white border rounded-xl p-3"><option value="">Select gender</option><option value="Male">Male</option><option value="Female">Female</option></select></div>
                    <div><label className="block text-xs font-semibold mb-1">Date of Birth</label><input type="date" name="dateOfBirth" value={regData.dateOfBirth} onChange={handleRegChange} className="w-full bg-white border rounded-xl p-3" /></div>
                    <div><label className="block text-xs font-semibold mb-1">Age</label><input type="text" name="age" value={regData.age} onChange={handleRegChange} placeholder="Age" className="w-full bg-white border rounded-xl p-3" /></div>
                  </div>
                </div>

                <div className="border rounded-3xl p-6 bg-slate-50/50 space-y-4">
                  <h3 className="font-bold text-red-600 uppercase text-xs tracking-wider">Contact Details</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div><label className="block text-xs font-semibold mb-1">Residential Address</label><input type="text" name="address" value={regData.address} onChange={handleRegChange} placeholder="Residential Address" className="w-full bg-white border rounded-xl p-3" /></div>
                    <div><label className="block text-xs font-semibold mb-1">Contact No. *</label><input type="tel" name="contactNo" value={regData.contactNo} onChange={handleRegChange} required placeholder="Contact No." className="w-full bg-white border rounded-xl p-3" /></div>
                  </div>
                </div>

                <div className="border rounded-3xl p-6 bg-slate-50/50 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div><label className="block text-xs font-semibold mb-1">Total Fees *</label><input type="number" name="totalFees" value={regData.totalFees} onChange={handleRegChange} required className="w-full bg-white border rounded-xl p-3" /></div>
                  <div><label className="block text-xs font-semibold mb-1">Paid Fees *</label><input type="number" name="paidFees" value={regData.paidFees} onChange={handleRegChange} required className="w-full bg-white border rounded-xl p-3" /></div>
                  <div><label className="block text-xs font-semibold mb-1">Pending Fees</label><input type="number" name="pendingFees" value={regData.pendingFees} readOnly className="w-full bg-red-50 border rounded-xl p-3 font-bold text-red-600" /></div>
                </div>

                <button type="submit" disabled={submitting} className="w-full bg-red-600 hover:bg-red-700 text-white font-black uppercase tracking-wider py-4 rounded-2xl shadow-lg shadow-red-600/30 text-xs transition-all">Save & Proceed to Payment</button>
              </form>
            </div>
          )}

          {/* TAB 3: PERSONAL TRAINER */}
          {activeTab === 'trainer' && (
            <div className="hf-form-card bg-white rounded-3xl shadow-sm border border-slate-200 p-6 md:p-8 max-w-3xl mx-auto">
              <h2 className="text-lg font-black uppercase tracking-wider text-neutral-900 mb-6 border-b pb-3">Personal Trainer Registration</h2>
              {successMsg && <div className="mb-4 bg-emerald-50 text-emerald-700 p-3 rounded-xl text-xs font-bold">{successMsg}</div>}

              <form onSubmit={handleTrainerSubmit} className="space-y-6 text-sm">
                <div className="border rounded-3xl p-6 bg-slate-50/50 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Personal Trainer Id *</label>
                      <input type="text" name="trainerId" value={trainerData.trainerId} onChange={handleTrainerChange} required className="w-full bg-white border rounded-xl p-3 font-bold" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Joining Date *</label>
                      <input type="date" name="joiningDate" value={trainerData.joiningDate} onChange={handleTrainerChange} required className="w-full bg-white border rounded-xl p-3" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">First Name *</label>
                      <input type="text" name="firstName" value={trainerData.firstName} onChange={handleTrainerChange} required placeholder="First Name" className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Middle Name</label>
                      <input type="text" name="middleName" value={trainerData.middleName} onChange={handleTrainerChange} placeholder="Middle Name" className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Last Name *</label>
                      <input type="text" name="lastName" value={trainerData.lastName} onChange={handleTrainerChange} required placeholder="Last Name" className="w-full bg-white border rounded-xl p-3" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Gender *</label>
                      <select name="gender" value={trainerData.gender} onChange={handleTrainerChange} className="w-full bg-white border rounded-xl p-3"><option value="">Select gender</option><option value="Male">Male</option><option value="Female">Female</option></select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Date of Birth</label>
                      <input type="date" name="dateOfBirth" value={trainerData.dateOfBirth} onChange={handleTrainerChange} className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Marital Status *</label>
                      <select name="maritalStatus" value={trainerData.maritalStatus} onChange={handleTrainerChange} className="w-full bg-white border rounded-xl p-3"><option value="">Select marital status</option><option value="Single">Single</option><option value="Married">Married</option></select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Residential Address</label>
                      <input type="text" name="address" value={trainerData.address} onChange={handleTrainerChange} placeholder="Residential Address" className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Contact No. *</label>
                      <input type="tel" name="contactNo" value={trainerData.contactNo} onChange={handleTrainerChange} required placeholder="Contact No." className="w-full bg-white border rounded-xl p-3" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Alternate Contact No.</label>
                      <input type="text" name="alternateContact" value={trainerData.alternateContact} onChange={handleTrainerChange} placeholder="Alternate Contact No." className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">E-Mail Id</label>
                      <input type="email" name="email" value={trainerData.email} onChange={handleTrainerChange} placeholder="E-Mail Id" className="w-full bg-white border rounded-xl p-3" />
                    </div>
                  </div>
                </div>

                <button type="submit" disabled={submitting} className="w-full bg-red-600 hover:bg-red-700 text-white font-black uppercase tracking-wider py-4 rounded-2xl shadow-lg shadow-red-600/30 text-xs transition-all">Save Personal Trainer</button>
              </form>
            </div>
          )}

          {/* TAB 4: MAKE PAYMENT / FEE LEDGER SECTION */}
          {activeTab === 'payment' && (
            <div className="hf-form-card bg-white rounded-3xl shadow-sm border border-slate-200 p-6 md:p-8 max-w-4xl mx-auto print:shadow-none print:border-none print:p-0">
              <h2 className="text-lg font-black uppercase tracking-wider text-neutral-900 mb-6 border-b pb-3 print:hidden">Make Payment & Package Allocation</h2>
              {successMsg && <div className="mb-4 bg-emerald-50 text-emerald-700 p-3 rounded-xl text-xs font-bold print:hidden">{successMsg}</div>}

              <form onSubmit={handlePaymentSubmit} className="space-y-6 text-sm print:space-y-3">
                <div className="border rounded-3xl p-6 bg-slate-50/50 space-y-4 print:border-none print:p-0 print:bg-white">
                  <h3 className="font-bold text-red-600 uppercase text-xs tracking-wider print:text-black">Hardcore Fitness Official Receipt</h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Member Id *</label>
                      <input type="text" name="memberId" value={paymentData.memberId} onChange={handlePaymentChange} required className="w-full bg-white border rounded-xl p-3 font-bold" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Member Name</label>
                      <input type="text" name="memberName" value={paymentData.memberName} onChange={handlePaymentChange} className="w-full bg-white border rounded-xl p-3 uppercase font-bold" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Contact No.</label>
                      <input type="text" name="contactNo" value={paymentData.contactNo} onChange={handlePaymentChange} className="w-full bg-white border rounded-xl p-3" />
                    </div>
                  </div>

                  <div className="flex items-center gap-6 p-3 bg-white rounded-2xl border">
                    <label className="flex items-center gap-2 font-semibold text-xs"><input type="checkbox" name="includePT" checked={paymentData.includePT} onChange={handlePaymentChange} /> PT Package</label>
                    <label className="flex items-center gap-2 font-semibold text-xs"><input type="checkbox" name="includeGym" checked={paymentData.includeGym} onChange={handlePaymentChange} /> Gym Package</label>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Receipt No.</label>
                      <input type="text" name="receiptNo" value={paymentData.receiptNo} onChange={handlePaymentChange} className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Receipt Date</label>
                      <input type="date" name="receiptDate" value={paymentData.receiptDate} onChange={handlePaymentChange} className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Discount Amount</label>
                      <input type="number" name="discountAmount" value={paymentData.discountAmount} onChange={handlePaymentChange} className="w-full bg-white border rounded-xl p-3" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Start Date</label>
                      <input type="date" name="startDate" value={paymentData.startDate} onChange={handlePaymentChange} className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">End Date</label>
                      <input type="date" name="endDate" value={paymentData.endDate} onChange={handlePaymentChange} className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Due Date</label>
                      <input type="date" name="dueDate" value={paymentData.dueDate} onChange={handlePaymentChange} className="w-full bg-white border rounded-xl p-3" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 bg-white p-4 rounded-2xl border sm:grid-cols-2 lg:grid-cols-5">
                    <div><label className="text-[10px] text-neutral-400 block">Total Fees</label><input type="text" name="totalFees" value={paymentData.totalFees} readOnly className="w-full border rounded-lg p-2 text-xs font-bold bg-slate-50" /></div>
                    <div><label className="text-[10px] text-neutral-400 block">Previously Paid</label><input type="text" value={paymentData.alreadyPaidFees} readOnly className="w-full border rounded-lg p-2 text-xs font-bold bg-slate-50" /></div>
                    <div><label className="text-[10px] text-neutral-400 block">Amount Paid Now *</label><input type="number" name="advanceAmount" min="1" step="0.01" value={paymentData.advanceAmount} onChange={handlePaymentChange} required className="w-full border border-red-300 rounded-lg p-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-red-100" /></div>
                    <div><label className="text-[10px] text-neutral-400 block">Total Paid After This</label><input type="text" value={paymentData.paidFees} readOnly className="w-full border rounded-lg p-2 text-xs font-bold text-emerald-600 bg-slate-50" /></div>
                    <div><label className="text-[10px] text-neutral-400 block">Remaining Balance</label><input type="text" value={paymentData.pendingFees} readOnly className="w-full border rounded-lg p-2 text-xs font-bold text-red-600 bg-slate-50" /></div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Payment Mode</label>
                      <select name="paymentMode" value={paymentData.paymentMode} onChange={handlePaymentChange} className="w-full bg-white border rounded-xl p-3"><option value="">Select payment mode</option><option value="Cash">Cash</option><option value="UPI">UPI / Online</option><option value="Card">Card</option></select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Narration / Remarks</label>
                      <input type="text" name="narration" value={paymentData.narration} onChange={handlePaymentChange} placeholder="Remarks..." className="w-full bg-white border rounded-xl p-3" />
                    </div>
                  </div>
                </div>

                <button type="submit" disabled={submitting} className="w-full bg-red-600 hover:bg-red-700 text-white font-black uppercase tracking-wider py-4 rounded-2xl shadow-lg shadow-red-600/30 text-xs print:hidden transition-all">Process Payment & Download Receipt</button>
              </form>
            </div>
          )}

          {/* TAB 5: ENQUIRY */}
          {activeTab === 'enquiry' && (
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-6 md:p-8 max-w-3xl mx-auto">
              <h2 className="text-lg font-black uppercase tracking-wider text-neutral-900 mb-6 border-b pb-3">New Member Enquiry Management</h2>
              {successMsg && <div className="mb-4 bg-emerald-50 text-emerald-700 p-3 rounded-xl text-xs font-bold">{successMsg}</div>}

              <form onSubmit={handleEnquirySubmit} className="space-y-6 text-sm">
                <div className="border rounded-3xl p-6 bg-slate-50/50 space-y-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Enquiry Id *</label>
                      <input type="text" name="enquiryId" value={enquiryData.enquiryId} onChange={handleEnquiryChange} required className="w-full bg-white border rounded-xl p-3 font-bold" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Enquiry Date *</label>
                      <input type="date" name="enquiryDate" value={enquiryData.enquiryDate} onChange={handleEnquiryChange} required className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Reply Date</label>
                      <input type="date" name="replyDate" value={enquiryData.replyDate} onChange={handleEnquiryChange} className="w-full bg-white border rounded-xl p-3" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Fitness Goal *</label>
                      <select name="fitnessGoal" value={enquiryData.fitnessGoal} onChange={handleEnquiryChange} className="w-full bg-white border rounded-xl p-3"><option value="">Select fitness goal</option><option value="Weight Loss">Weight Loss</option><option value="Muscle Building">Muscle Building</option><option value="General Fitness">General Fitness</option></select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Enquiry Type *</label>
                      <select name="enquiryType" value={enquiryData.enquiryType} onChange={handleEnquiryChange} className="w-full bg-white border rounded-xl p-3"><option value="">Select enquiry type</option><option value="Walk-in">Walk-in</option><option value="Call">Call</option><option value="Social Media">Social Media</option></select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">First Name *</label>
                      <input type="text" name="firstName" value={enquiryData.firstName} onChange={handleEnquiryChange} required placeholder="First Name" className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Middle Name</label>
                      <input type="text" name="middleName" value={enquiryData.middleName} onChange={handleEnquiryChange} placeholder="Middle Name" className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Last Name *</label>
                      <input type="text" name="lastName" value={enquiryData.lastName} onChange={handleEnquiryChange} required placeholder="Last Name" className="w-full bg-white border rounded-xl p-3" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Gender *</label>
                      <select name="gender" value={enquiryData.gender} onChange={handleEnquiryChange} className="w-full bg-white border rounded-xl p-3"><option value="">Select gender</option><option value="Male">Male</option><option value="Female">Female</option></select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Date of Birth</label>
                      <input type="date" name="dateOfBirth" value={enquiryData.dateOfBirth} onChange={handleEnquiryChange} className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Feedback / Notes</label>
                      <input type="text" name="feedback" value={enquiryData.feedback} onChange={handleEnquiryChange} placeholder="Feedback / Notes" className="w-full bg-white border rounded-xl p-3" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Residential Address</label>
                      <input type="text" name="address" value={enquiryData.address} onChange={handleEnquiryChange} placeholder="Residential Address" className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Contact No. *</label>
                      <input type="tel" name="contactNo" value={enquiryData.contactNo} onChange={handleEnquiryChange} required placeholder="Contact No." className="w-full bg-white border rounded-xl p-3" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Alternate Contact No.</label>
                      <input type="text" name="alternateContact" value={enquiryData.alternateContact} onChange={handleEnquiryChange} placeholder="Alternate Contact No." className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">E-Mail Id</label>
                      <input type="email" name="email" value={enquiryData.email} onChange={handleEnquiryChange} placeholder="E-Mail Id" className="w-full bg-white border rounded-xl p-3" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Handled By</label>
                      <input type="text" name="handledBy" value={enquiryData.handledBy} onChange={handleEnquiryChange} placeholder="Handled By" className="w-full bg-white border rounded-xl p-3 font-bold" />
                    </div>
                  </div>
                </div>

                <button type="submit" disabled={submitting} className="w-full bg-red-600 hover:bg-red-700 text-white font-black uppercase tracking-wider py-4 rounded-2xl shadow-lg shadow-red-600/30 text-xs">Save Enquiry Details</button>
              </form>
            </div>
          )}

        </main>
      </div>
    </div>
  );
}