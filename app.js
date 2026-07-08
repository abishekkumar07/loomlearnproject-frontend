const state = {
    user: JSON.parse(localStorage.getItem("loomlearnUser") || "null"),
};

const API_BASE_URL = "https://loomlearnproject-backend.onrender.com";

const els = {
    authPanel: document.querySelector("#authPanel"),
    profilePanel: document.querySelector("#profilePanel"),
    profileName: document.querySelector("#profileName"),
    profileMeta: document.querySelector("#profileMeta"),
    status: document.querySelector("#status"),
    pageTitle: document.querySelector("#pageTitle"),
    stats: document.querySelector("#stats"),
    coursesList: document.querySelector("#coursesList"),
    subjectsList: document.querySelector("#subjectsList"),
    enrollmentsPanel: document.querySelector("#enrollmentsPanel"),
    enrollmentsEyebrow: document.querySelector("#enrollmentsEyebrow"),
    enrollmentsTitle: document.querySelector("#enrollmentsTitle"),
    enrollmentsList: document.querySelector("#enrollmentsList"),
    pendingMentorsList: document.querySelector("#pendingMentorsList"),
    adminPanel: document.querySelector("#adminPanel"),
    courseFormPanel: document.querySelector("#courseFormPanel"),
    refreshBtn: document.querySelector("#refreshBtn"),
    toast: document.querySelector("#toast"),
};

function tokenHeaders() {
    return state.user?.token ? { Authorization: `Bearer ${state.user.token}` } : {};
}

async function api(path, options = {}) {
    const url = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...tokenHeaders(),
            ...(options.headers || {}),
        },
    });

    const text = await response.text();
    let data = text;
    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        data = text;
    }

    if (!response.ok) {
        const message = data?.message || data?.error || data || "Request failed";
        throw new Error(message);
    }

    return data;
}

function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("show");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => els.toast.classList.remove("show"), 3000);
}

function saveUser(user) {
    state.user = user;
    localStorage.setItem("loomlearnUser", JSON.stringify(user));
    renderShell();
    loadDashboard();
}

function clearUser() {
    state.user = null;
    localStorage.removeItem("loomlearnUser");
    const loginForm = document.querySelector("#loginForm");
    loginForm.reset();
    loginForm.email.value = "";
    loginForm.password.value = "";
    setAuthMode("login");
    renderShell();
}

function roleLabel(role) {
    return (role || "").replaceAll("_", " ").toLowerCase().replace(/\b\w/g, char => char.toUpperCase());
}

function renderShell() {
    const signedIn = Boolean(state.user);
    els.authPanel.classList.toggle("hidden", signedIn);
    els.profilePanel.classList.toggle("hidden", !signedIn);
    els.refreshBtn.classList.toggle("hidden", !signedIn);
    els.adminPanel.classList.toggle("hidden", state.user?.role !== "ACADEMIC_ADMIN");
    els.courseFormPanel.classList.toggle("hidden", !["ACADEMIC_ADMIN", "MENTOR"].includes(state.user?.role));
    els.enrollmentsPanel.classList.toggle("hidden", !["ACADEMIC_ADMIN", "LEARNER"].includes(state.user?.role));

    if (!signedIn) {
        els.status.textContent = "Not signed in";
        els.pageTitle.textContent = "Welcome to LoomLearn";
        els.stats.innerHTML = "";
        els.coursesList.className = "list empty-state";
        els.coursesList.textContent = "Sign in to load courses.";
        els.subjectsList.className = "chips empty-state";
        els.subjectsList.textContent = "Sign in to load subjects.";
        els.enrollmentsList.className = "list empty-state";
        els.enrollmentsList.textContent = "Enroll in a course to see it here.";
        return;
    }

    els.profileName.textContent = state.user.fullName;
    els.profileMeta.textContent = `${roleLabel(state.user.role)} · ${state.user.email}`;
    els.status.textContent = `${roleLabel(state.user.role)} dashboard`;
    els.pageTitle.textContent = `Hello, ${state.user.fullName.split(" ")[0]}`;
    els.enrollmentsEyebrow.textContent = state.user.role === "ACADEMIC_ADMIN" ? "Admin" : "My learning";
    els.enrollmentsTitle.textContent = state.user.role === "ACADEMIC_ADMIN" ? "All enrollments" : "Enrollments";
}

function renderStats(data = {}) {
    const fallback = [
        ["Courses", data.totalCourses ?? 0],
        ["Enrollments", data.totalEnrollments ?? 0],
        ["Users", data.totalUsers ?? "-"],
        ["Pending mentors", data.pendingMentors ?? "-"],
    ];

    els.stats.innerHTML = fallback.map(([label, value]) => `
        <article class="stat">
            <p class="eyebrow">${label}</p>
            <strong>${value}</strong>
        </article>
    `).join("");
}

function renderCourses(courses = []) {
    const uniqueCourses = Array.from(new Map(courses.map(course => [
        `${course.title || ""}`.trim().toLowerCase(),
        course,
    ])).values());

    if (!uniqueCourses.length) {
        els.coursesList.className = "list empty-state";
        els.coursesList.textContent = "No courses yet. Mentors and admins can add the first one.";
        return;
    }

    els.coursesList.className = "list";
    els.coursesList.innerHTML = uniqueCourses.map(course => `
        <article class="course">
            <div class="course-top">
                <div>
                    <span class="pill">${course.category}</span>
                    <h3>${course.title}</h3>
                </div>
                <strong class="price">${Number(course.price || 0).toLocaleString(undefined, { style: "currency", currency: "USD" })}</strong>
            </div>
            <p>${course.description}</p>
            ${state.user?.role === "LEARNER" ? `<button class="secondary" type="button" data-enroll="${course.id}">Enroll</button>` : ""}
        </article>
    `).join("");
}

function renderSubjects(subjects = []) {
    const subjectNames = new Map([
        ["amar", "Web Development"],
        ["arun", "Data Structures"],
        ["cprogram", "C Programming"],
    ]);
    const uniqueSubjects = Array.from(new Set(subjects.map(subject => {
        const name = `${subject.name || ""}`.trim();
        return subjectNames.get(name.toLowerCase()) || name;
    }).filter(Boolean)));

    if (!uniqueSubjects.length) {
        els.subjectsList.className = "chips empty-state";
        els.subjectsList.textContent = "No subjects available yet.";
        return;
    }

    els.subjectsList.className = "chips";
    els.subjectsList.innerHTML = uniqueSubjects.map(name => `<span class="chip">${name}</span>`).join("");
}

function renderEnrollments(enrollments = []) {
    if (!enrollments.length) {
        els.enrollmentsList.className = "list empty-state";
        els.enrollmentsList.textContent = state.user?.role === "ACADEMIC_ADMIN"
            ? "No users have enrolled yet."
            : "No enrollments yet.";
        return;
    }

    const isAdmin = state.user?.role === "ACADEMIC_ADMIN";
    els.enrollmentsList.className = "list";
    els.enrollmentsList.innerHTML = enrollments.map(item => `
        <article class="enrollment">
            <div>
                <strong>${item.courseTitle || `Course #${item.courseId}`}</strong>
                ${isAdmin ? `<p>${item.userName || `User #${item.userId}`} ${item.userEmail ? `· ${item.userEmail}` : ""}</p>` : ""}
            </div>
            <p>Enrolled ${new Date(item.enrolledAt).toLocaleString()}</p>
            ${isAdmin ? `<button class="danger" type="button" data-delete-enrollment="${item.id}">Delete</button>` : ""}
        </article>
    `).join("");
}

function renderMentors(mentors = []) {
    if (!mentors.length) {
        els.pendingMentorsList.className = "list empty-state";
        els.pendingMentorsList.textContent = "No pending mentors.";
        return;
    }

    els.pendingMentorsList.className = "list";
    els.pendingMentorsList.innerHTML = mentors.map(mentor => `
        <article class="mentor">
            <strong>${mentor.fullName}</strong>
            <p>${mentor.email}</p>
            <button class="secondary" type="button" data-approve="${mentor.id}">Approve</button>
        </article>
    `).join("");
}

async function loadDashboard() {
    if (!state.user) {
        return;
    }

    try {
        const dashboardPath = state.user.role === "ACADEMIC_ADMIN"
            ? "/api/dashboard/admin"
            : state.user.role === "MENTOR"
                ? `/api/dashboard/mentor/${state.user.id}`
                : `/api/dashboard/learner/${state.user.id}`;

        const [dashboard, courses, subjects] = await Promise.all([
            api(dashboardPath),
            api("/api/courses"),
            api("/api/subjects"),
        ]);

        renderStats(dashboard);
        renderCourses(courses);
        renderSubjects(subjects);

        if (state.user.role === "ACADEMIC_ADMIN") {
            renderEnrollments(await api("/api/enrollments"));
        } else if (state.user.role === "LEARNER") {
            renderEnrollments(await api(`/api/enrollments/user/${state.user.id}`));
        }

        if (state.user.role === "ACADEMIC_ADMIN") {
            renderMentors(await api("/api/admin/pending-mentors"));
        }
    } catch (error) {
        showToast(error.message);
    }
}

function setAuthMode(mode) {
    document.querySelector("#loginTab").classList.toggle("active", mode === "login");
    document.querySelector("#registerTab").classList.toggle("active", mode === "register");
    document.querySelector("#loginForm").classList.toggle("hidden", mode !== "login");
    document.querySelector("#registerForm").classList.toggle("hidden", mode !== "register");
}

document.querySelector("#loginTab").addEventListener("click", () => setAuthMode("login"));
document.querySelector("#registerTab").addEventListener("click", () => setAuthMode("register"));
document.querySelector("#logoutBtn").addEventListener("click", clearUser);
els.refreshBtn.addEventListener("click", loadDashboard);


document.querySelector("#loginForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
        saveUser(await api("/api/auth/login", {
            method: "POST",
            body: JSON.stringify(Object.fromEntries(form)),
        }));
        showToast("Signed in successfully");
    } catch (error) {
        showToast(error.message);
    }
});

document.querySelector("#registerForm").addEventListener("submit", async event => {
    event.preventDefault();
    const registerForm = event.currentTarget;
    const data = Object.fromEntries(new FormData(registerForm));
    try {
        await api("/api/auth/register", {
            method: "POST",
            body: JSON.stringify(data),
        });
        registerForm.reset();
        const loginForm = document.querySelector("#loginForm");
        loginForm.email.value = data.email;
        loginForm.password.value = "";
        setAuthMode("login");
        showToast("Account created successfully. Please login.");
    } catch (error) {
        showToast(error.message);
    }
});

document.querySelector("#courseForm").addEventListener("submit", async event => {
    event.preventDefault();
    const courseForm = event.currentTarget;
    const submitButton = courseForm.querySelector("button[type='submit']");
    if (submitButton.disabled) {
        return;
    }

    const data = Object.fromEntries(new FormData(courseForm));
    data.title = data.title.trim();
    data.category = data.category.trim();
    data.description = data.description.trim();
    data.price = Number(data.price);
    submitButton.disabled = true;
    submitButton.textContent = "Saving...";

    try {
        await api("/api/courses", {
            method: "POST",
            body: JSON.stringify(data),
        });
        courseForm.reset();
        showToast("Course added successfully.");
        loadDashboard();
    } catch (error) {
        showToast(error.message);
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Add course";
    }
});

document.addEventListener("click", async event => {
    const enrollId = event.target.closest("[data-enroll]")?.dataset.enroll;
    const approveId = event.target.closest("[data-approve]")?.dataset.approve;
    const deleteEnrollmentId = event.target.closest("[data-delete-enrollment]")?.dataset.deleteEnrollment;

    try {
        if (enrollId) {
            await api(`/api/enrollments?userId=${state.user.id}&courseId=${enrollId}`, { method: "POST" });
            showToast("Enrollment created");
            loadDashboard();
        }

        if (approveId) {
            await api(`/api/admin/approve/${approveId}`, { method: "PUT" });
            showToast("Mentor approved");
            loadDashboard();
        }

        if (deleteEnrollmentId) {
            await api(`/api/enrollments/${deleteEnrollmentId}`, { method: "DELETE" });
            showToast("Enrollment deleted");
            loadDashboard();
        }
    } catch (error) {
        showToast(error.message);
    }
});

renderShell();
if (state.user) {
    loadDashboard();
}
