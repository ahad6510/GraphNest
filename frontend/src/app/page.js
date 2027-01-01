'use client';
import ProctorAgent from '../components/ProctorAgent';
/**
- Author: Abdul Ahad Khan
- Roll Number: 24BCD002
 */
import React, { useState, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import { jwtDecode } from "jwt-decode";

const GOOGLE_CLIENT_ID = "1091505976080-3e7f5apg5nv00o1r6qd58hteitfgfduj.apps.googleusercontent.com";
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export default function Home() {
  const [user, setUser] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // --- INTERVIEW CODE & ASSESSMENT STATE ---
  const [codeInput, setCodeInput] = useState('');
  const [joinError, setJoinError] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [finalResult, setFinalResult] = useState(null);

  // --- WORKSPACE STATE ---
  const [currentSlug, setCurrentSlug] = useState('');
  const [problemList, setProblemList] = useState([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [solvedProblems, setSolvedProblems] = useState(new Set());
  const [proctorWarnings, setProctorWarnings] = useState(0);

  const [questionData, setQuestionData] = useState(null);
  const [lang, setLang] = useState('cpp');
  const [code, setCode] = useState('');
  const [executionResult, setExecutionResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);

  const [timeRemaining, setTimeRemaining] = useState(2700);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  // --- LOCAL STORAGE KEY HELPER ---
  const getCodeKey = (assessmentCode, slug, language) =>
    `graphnest_code_${assessmentCode}_${slug}_${language}`;

  const getWarningKey = (assessmentCode, email) =>
    `graphnest_warnings_${assessmentCode}_${email}`;

  // --- REUSABLE JOIN / AUTO-RESUME LOGIC ---
  const joinAssessment = async (codeToJoin, currentUser) => {
    setIsJoining(true);
    setJoinError('');
    try {
      const normalizedCode = codeToJoin.trim().toUpperCase();
      const res = await fetch(`${API_URL}/api/assessments/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: normalizedCode,
          candidateEmail: currentUser.email,
          candidateName: currentUser.name || currentUser.given_name
        })
      });

      const data = await res.json();
      if (!res.ok) {
        localStorage.removeItem('graphnest_active_code');
        localStorage.removeItem('graphnest_active_slug');
        setJoinError(data.error || 'Invalid interview code.');
        return;
      }

      // Persist active code so refresh stays inside the workspace
      localStorage.setItem('graphnest_active_code', data.assessment.code);

      const serverWarnings =
        data.attempt?.warningCount ?? data.attempt?.proctoringLogs?.length ?? 0;
      const savedLocalWarnings = Number(
        localStorage.getItem(getWarningKey(data.assessment.code, currentUser.email)) || 0
      );
      const syncedWarnings = Math.max(serverWarnings, savedLocalWarnings);
      setProctorWarnings(syncedWarnings);

      // If candidate already finished this test, show their saved verdict
      if (data.attempt.status !== 'IN_PROGRESS') {
        setActiveAssessment(data.assessment);
        setFinalResult({
          status: data.attempt.status,
          solvedCount: data.attempt.solvedSlugs.length,
          totalQuestions: data.assessment.questionSlugs.length,
          passingCount: data.assessment.passingCount
        });
        return;
      }

      setActiveAssessment(data.assessment);
      setProblemList(data.questions);
      setSolvedProblems(new Set(data.attempt.solvedSlugs || []));
      setTimeRemaining(data.remainingSeconds); // Server-synced: won't reset on refresh
      setIsTimerRunning(true);

      if (data.questions.length > 0) {
        const savedSlug = localStorage.getItem('graphnest_active_slug');
        const validSaved = data.questions.find((q) => q.slug === savedSlug);
        setCurrentSlug(validSaved ? savedSlug : data.questions[0].slug);
      }
    } catch (err) {
      setJoinError('Could not connect to server. Please try again.');
    } finally {
      setIsJoining(false);
    }
  };

  // --- 1. LOAD SAVED USER & AUTO-RESUME ACTIVE INTERVIEW ON MOUNT ---
  useEffect(() => {
    const initSession = async () => {
      const savedUser = localStorage.getItem('graphnest_user');
      const savedCode = localStorage.getItem('graphnest_active_code');

      if (savedUser) {
        const parsedUser = JSON.parse(savedUser);
        setUser(parsedUser);
        if (savedCode) {
          await joinAssessment(savedCode, parsedUser);
        }
      }
      setIsCheckingAuth(false);
    };
    initSession();
  }, []);

  // --- 2. SERVER-SYNCED COUNTDOWN TIMER ---
  useEffect(() => {
    if (!isTimerRunning || !activeAssessment || finalResult) return;

    const interval = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          handleFinishInterview();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isTimerRunning, activeAssessment, finalResult]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // --- 3. FETCH ACTIVE QUESTION DETAILS & RESTORE SAVED CODE ---
  useEffect(() => {
    if (!currentSlug || !activeAssessment) return;
    localStorage.setItem('graphnest_active_slug', currentSlug);

    const fetchQuestion = async () => {
      setQuestionData(null);
      setExecutionResult(null);
      try {
        const response = await fetch(`${API_URL}/api/questions/${currentSlug}`);
        const data = await response.json();
        setQuestionData(data);

        const savedLang = localStorage.getItem(`graphnest_lang_${activeAssessment.code}_${currentSlug}`) || 'cpp';
        setLang(savedLang);

        const savedCode = localStorage.getItem(getCodeKey(activeAssessment.code, currentSlug, savedLang));
        if (savedCode !== null) {
          setCode(savedCode);
        } else if (data.templates) {
          setCode(data.templates[savedLang]);
        }
      } catch (err) {
        console.error("Failed to fetch question:", err);
      }
    };
    fetchQuestion();
  }, [currentSlug, activeAssessment]);

  useEffect(() => {
    if (!questionData || !questionData.templates || !activeAssessment) return;
    localStorage.setItem(`graphnest_lang_${activeAssessment.code}_${currentSlug}`, lang);

    const savedCode = localStorage.getItem(getCodeKey(activeAssessment.code, currentSlug, lang));
    if (savedCode !== null) {
      setCode(savedCode);
    } else {
      setCode(questionData.templates[lang]);
    }
  }, [lang, questionData]);

  // --- AUTH HANDLERS ---
  const handleLoginSuccess = (credentialResponse) => {
    const decoded = jwtDecode(credentialResponse.credential);
    setUser(decoded);
    localStorage.setItem('graphnest_user', JSON.stringify(decoded));
  };

  const handleLogout = () => {
    const prevCode = activeAssessment?.code;
    const prevEmail = user?.email;
    setUser(null);
    setActiveAssessment(null);
    setFinalResult(null);
    setProblemList([]);
    setSolvedProblems(new Set());
    setProctorWarnings(0);
    setIsTimerRunning(false);
    localStorage.removeItem('graphnest_user');
    localStorage.removeItem('graphnest_active_code');
    localStorage.removeItem('graphnest_active_slug');
    if (prevCode && prevEmail) {
      localStorage.removeItem(getWarningKey(prevCode, prevEmail));
    }
  };

  // --- JOIN INTERVIEW BY CODE ---
  const handleJoinInterview = async (e) => {
    e.preventDefault();
    if (!codeInput.trim() || !user) return;
    await joinAssessment(codeInput, user);
  };

  // --- FINISH INTERVIEW & GET SELECTION VERDICT ---
  const handleFinishInterview = async () => {
    if (!activeAssessment || !user) return;
    setIsTimerRunning(false);
    try {
      const res = await fetch(`${API_URL}/api/assessments/finish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: activeAssessment.code,
          candidateEmail: user.email
        })
      });
      const data = await res.json();
      if (res.ok) {
        setFinalResult(data);
        localStorage.removeItem(getWarningKey(activeAssessment.code, user.email));
      }
    } catch (err) {
      console.error('Failed to finish interview:', err);
    }
  };

  // ==========================================
  // CODE EXECUTION DRIVER LOGIC
  // ==========================================
  const handleExecute = async (mode) => {
    setIsRunning(true);
    setExecutionResult(null);
    let finalCodeToRun = code;

    const cppHeaders = `#include <iostream>\n#include <vector>\n#include <algorithm>\n#include <unordered_map>\nusing namespace std;\n`;

    if (currentSlug === 'two-sum') {
      if (mode === 'run') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nvoid printVec(vector<int>& v) { cout << "["; for(int i=0; i<v.size(); i++) cout << v[i] << (i<v.size()-1 ? "," : ""); cout << "]"; }\nint main() { Solution sol; vector<int> nums = {2,7,11,15}; vector<int> res = sol.twoSum(nums, 9); cout << "--- Run Code (Example 1) ---\\nInput: nums = [2,7,11,15], target = 9\\nExpected: [0,1]\\nActual: "; printVec(res); cout << "\\n"; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\nsol = Solution()\nres = sol.twoSum([2,7,11,15], 9)\nprint("--- Run Code (Example 1) ---\\nInput: nums = [2,7,11,15], target = 9\\nExpected: [0, 1]\\nActual:", res)`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nlet res = twoSum([2,7,11,15], 9);\nconsole.log("--- Run Code (Example 1) ---\\nInput: nums = [2,7,11,15], target = 9\\nExpected: [0,1]\\nActual:", JSON.stringify(res));`;
        }
      } else if (mode === 'submit') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nvoid printVec(vector<int>& v) { cout << "["; for(int i=0; i<v.size(); i++) cout << v[i] << (i<v.size()-1 ? "," : ""); cout << "]"; }\nint main() { Solution sol; vector<pair<vector<int>, int>> inputs = {{{2,7,11,15}, 9}, {{3,2,4}, 6}, {{3,3}, 6}, {{0,4,3,0}, 0}, {{-1,-2,-3,-4,-5}, -8}, {{10,20,30,40,50}, 90}, {{2,5,5,11}, 10}, {{-10,7,19,15}, 9}, {{150,24,79,50,88,345,3}, 200}, {{1,2,3,4,5,6,7,8,9,10}, 19}}; vector<vector<int>> expected = {{0,1}, {1,2}, {0,1}, {0,3}, {2,4}, {3,4}, {1,2}, {0,2}, {0,3}, {8,9}}; int passed = 0; for(int i=0; i<inputs.size(); i++) { vector<int> res = sol.twoSum(inputs[i].first, inputs[i].second); vector<int> s_res = res; vector<int> s_exp = expected[i]; sort(s_res.begin(), s_res.end()); sort(s_exp.begin(), s_exp.end()); if(res.size() == 2 && s_res == s_exp) passed++; else { cout << "Failed Test Case " << i+1 << "\\nInput: nums = "; printVec(inputs[i].first); cout << ", target = " << inputs[i].second << "\\nExpected: "; printVec(expected[i]); cout << "\\nActual: "; printVec(res); cout << "\\n"; return 0; } } cout << "Accepted! " << passed << "/" << inputs.size() << " cases passed." << endl; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\ncases = [([2,7,11,15], 9, [0,1]), ([3,2,4], 6, [1,2]), ([3,3], 6, [0,1]), ([0,4,3,0], 0, [0,3]), ([-1,-2,-3,-4,-5], -8, [2,4]), ([10,20,30,40,50], 90, [3,4]), ([2,5,5,11], 10, [1,2]), ([-10,7,19,15], 9, [0,2]), ([150,24,79,50,88,345,3], 200, [0,3]), ([1,2,3,4,5,6,7,8,9,10], 19, [8,9])]\npassed = 0\nsol = Solution()\nfor i, (nums, target, exp) in enumerate(cases):\n    res = sol.twoSum(nums, target)\n    if res and sorted(res) == sorted(exp): passed += 1\n    else: print(f"Failed Test Case {i+1}\\nInput: nums = {nums}, target = {target}\\nExpected: {exp}\\nActual: {res}"); exit()\nprint(f"Accepted! {passed}/{len(cases)} cases passed.")`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nconst cases = [ {n:[2,7,11,15], t:9, e:[0,1]}, {n:[3,2,4], t:6, e:[1,2]}, {n:[3,3], t:6, e:[0,1]}, {n:[0,4,3,0], t:0, e:[0,3]}, {n:[-1,-2,-3,-4,-5], t:-8, e:[2,4]}, {n:[10,20,30,40,50], t:90, e:[3,4]}, {n:[2,5,5,11], t:10, e:[1,2]}, {n:[-10,7,19,15], t:9, e:[0,2]}, {n:[150,24,79,50,88,345,3], t:200, e:[0,3]}, {n:[1,2,3,4,5,6,7,8,9,10], t:19, e:[8,9]} ]; let passed = 0; for(let i=0; i<cases.length; i++) { let res = twoSum(cases[i].n, cases[i].t); let s_res = res ? [...res].sort().toString() : ""; let s_exp = [...cases[i].e].sort().toString(); if(res && s_res === s_exp) passed++; else { console.log(\`Failed Test Case \${i+1}\\nInput: nums = [\${cases[i].n}], target = \${cases[i].t}\\nExpected: [\${cases[i].e}]\\nActual: [\${res}]\`); process.exit(0); } } console.log(\`Accepted! \${passed}/\${cases.length} cases passed.\`);`;
        }
      }
    } else if (currentSlug === '3sum') {
      if (mode === 'run') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nvoid printVec(vector<int>& v) { cout << "["; for(int i=0; i<v.size(); i++) cout << v[i] << (i<v.size()-1 ? "," : ""); cout << "]"; }\nvoid print2D(vector<vector<int>>& v) { cout << "["; for(int i=0; i<v.size(); i++) { printVec(v[i]); cout << (i<v.size()-1 ? "," : ""); } cout << "]"; }\nint main() { Solution sol; vector<int> nums = {-1,0,1,2,-1,-4}; vector<vector<int>> res = sol.threeSum(nums); cout << "--- Run Code (Example 1) ---\\nInput: nums = [-1,0,1,2,-1,-4]\\nExpected: [[-1,-1,2],[-1,0,1]]\\nActual: "; print2D(res); cout << "\\n"; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\nsol = Solution()\nres = sol.threeSum([-1,0,1,2,-1,-4])\nprint("--- Run Code (Example 1) ---\\nInput: nums = [-1,0,1,2,-1,-4]\\nExpected: [[-1, -1, 2], [-1, 0, 1]]\\nActual:", res)`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nlet res = threeSum([-1,0,1,2,-1,-4]);\nconsole.log("--- Run Code (Example 1) ---\\nInput: nums = [-1,0,1,2,-1,-4]\\nExpected: [[-1,-1,2],[-1,0,1]]\\nActual:", JSON.stringify(res));`;
        }
      } else if (mode === 'submit') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nvoid printVec(vector<int>& v) { cout << "["; for(int i=0; i<v.size(); i++) cout << v[i] << (i<v.size()-1 ? "," : ""); cout << "]"; }\nvoid print2D(vector<vector<int>>& v) { cout << "["; for(int i=0; i<v.size(); i++) { printVec(v[i]); cout << (i<v.size()-1 ? "," : ""); } cout << "]"; }\nint main() { Solution sol; vector<vector<int>> inputs = {{-1,0,1,2,-1,-4}, {0,1,1}, {0,0,0}, {0,0,0,0}, {-2,0,1,1,2}, {-1,0,1,0}, {-2,0,0,2,2}, {-1,-1,-1,2,2}, {1,2,-2,-1}, {3,0,-2,-1,1,2}}; vector<vector<vector<int>>> expected = {{{-1,-1,2},{-1,0,1}}, {}, {{0,0,0}}, {{0,0,0}}, {{-2,0,2},{-2,1,1}}, {{-1,0,1}}, {{-2,0,2}}, {{-1,-1,2}}, {}, {{-2,-1,3},{-2,0,2},{-1,0,1}}}; int passed = 0; for(int i=0; i<inputs.size(); i++) { vector<vector<int>> res = sol.threeSum(inputs[i]); vector<vector<int>> s_res = res; vector<vector<int>> s_exp = expected[i]; for(auto& v : s_res) sort(v.begin(), v.end()); sort(s_res.begin(), s_res.end()); for(auto& v : s_exp) sort(v.begin(), v.end()); sort(s_exp.begin(), s_exp.end()); if(s_res == s_exp) passed++; else { cout << "Failed Test Case " << i+1 << "\\nInput: nums = "; printVec(inputs[i]); cout << "\\nExpected: "; print2D(expected[i]); cout << "\\nActual: "; print2D(res); cout << "\\n"; return 0; } } cout << "Accepted! " << passed << "/" << inputs.size() << " cases passed." << endl; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\ncases = [([-1,0,1,2,-1,-4], [[-1,-1,2],[-1,0,1]]), ([0,1,1], []), ([0,0,0], [[0,0,0]]), ([0,0,0,0], [[0,0,0]]), ([-2,0,1,1,2], [[-2,0,2],[-2,1,1]]), ([-1,0,1,0], [[-1,0,1]]), ([-2,0,0,2,2], [[-2,0,2]]), ([-1,-1,-1,2,2], [[-1,-1,2]]), ([1,2,-2,-1], []), ([3,0,-2,-1,1,2], [[-2,-1,3],[-2,0,2],[-1,0,1]])]\npassed = 0\nsol = Solution()\nfor i, (nums, exp) in enumerate(cases):\n    res = sol.threeSum(nums)\n    s_res = sorted([sorted(x) for x in res]) if res else []\n    s_exp = sorted([sorted(x) for x in exp])\n    if s_res == s_exp: passed += 1\n    else: print(f"Failed Test Case {i+1}\\nInput: nums = {nums}\\nExpected: {exp}\\nActual: {res}"); exit()\nprint(f"Accepted! {passed}/{len(cases)} cases passed.")`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nconst cases = [ {n:[-1,0,1,2,-1,-4], e:[[-1,-1,2],[-1,0,1]]}, {n:[0,1,1], e:[]}, {n:[0,0,0], e:[[0,0,0]]}, {n:[0,0,0,0], e:[[0,0,0]]}, {n:[-2,0,1,1,2], e:[[-2,0,2],[-2,1,1]]}, {n:[-1,0,1,0], e:[[-1,0,1]]}, {n:[-2,0,0,2,2], e:[[-2,0,2]]}, {n:[-1,-1,-1,2,2], e:[[-1,-1,2]]}, {n:[1,2,-2,-1], e:[]}, {n:[3,0,-2,-1,1,2], e:[[-2,-1,3],[-2,0,2],[-1,0,1]]} ]; let passed = 0; const sort2D = (arr) => arr ? [...arr].map(a => [...a].sort((x,y)=>x-y)).sort((a,b) => { for(let i=0;i<a.length;i++){if(a[i]!==b[i])return a[i]-b[i];} return 0; }) : []; for(let i=0; i<cases.length; i++) { let res = threeSum(cases[i].n); let s_res = JSON.stringify(sort2D(res)); let s_exp = JSON.stringify(sort2D(cases[i].e)); if(s_res === s_exp) passed++; else { console.log(\`Failed Test Case \${i+1}\\nInput: nums = [\${cases[i].n}]\\nExpected: \${JSON.stringify(cases[i].e)}\\nActual: \${JSON.stringify(res)}\`); process.exit(0); } } console.log(\`Accepted! \${passed}/\${cases.length} cases passed.\`);`;
        }
      }
    } else if (currentSlug === 'merge-intervals') {
      if (mode === 'run') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nvoid print2D(vector<vector<int>>& v) { cout << "["; for(int i=0; i<v.size(); i++) { cout << "[" << v[i][0] << "," << v[i][1] << "]"; cout << (i<v.size()-1 ? "," : ""); } cout << "]"; }\nint main() { Solution sol; vector<vector<int>> intervals = {{1,3},{2,6},{8,10},{15,18}}; vector<vector<int>> res = sol.merge(intervals); cout << "--- Run Code (Example 1) ---\\nInput: intervals = [[1,3],[2,6],[8,10],[15,18]]\\nExpected: [[1,6],[8,10],[15,18]]\\nActual: "; print2D(res); cout << "\\n"; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\nsol = Solution()\nres = sol.merge([[1,3],[2,6],[8,10],[15,18]])\nprint("--- Run Code (Example 1) ---\\nInput: intervals = [[1,3],[2,6],[8,10],[15,18]]\\nExpected: [[1, 6], [8, 10], [15, 18]]\\nActual:", res)`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nlet res = merge([[1,3],[2,6],[8,10],[15,18]]);\nconsole.log("--- Run Code (Example 1) ---\\nInput: intervals = [[1,3],[2,6],[8,10],[15,18]]\\nExpected: [[1,6],[8,10],[15,18]]\\nActual:", JSON.stringify(res));`;
        }
      } else if (mode === 'submit') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nvoid print2D(vector<vector<int>>& v) { cout << "["; for(int i=0; i<v.size(); i++) { cout << "[" << v[i][0] << "," << v[i][1] << "]"; cout << (i<v.size()-1 ? "," : ""); } cout << "]"; }\nint main() { Solution sol; vector<vector<vector<int>>> inputs = {{{1,3},{2,6},{8,10},{15,18}}, {{1,4},{4,5}}, {{4,7},{1,4}}, {{1,4},{2,3}}, {{1,10},{2,9},{3,8}}, {{1,2},{3,4},{5,6}}, {{1,5}}, {{1,4},{1,4}}, {{0,0},{1,2},{2,2}}, {{2,3},{4,5},{6,7},{8,9},{1,10}}}; vector<vector<vector<int>>> expected = {{{1,6},{8,10},{15,18}}, {{1,5}}, {{1,7}}, {{1,4}}, {{1,10}}, {{1,2},{3,4},{5,6}}, {{1,5}}, {{1,4}}, {{0,0},{1,2}}, {{1,10}}}; int passed = 0; for(int i=0; i<inputs.size(); i++) { vector<vector<int>> res = sol.merge(inputs[i]); if(res == expected[i]) passed++; else { cout << "Failed Test Case " << i+1 << "\\nInput: intervals = "; print2D(inputs[i]); cout << "\\nExpected: "; print2D(expected[i]); cout << "\\nActual: "; print2D(res); cout << "\\n"; return 0; } } cout << "Accepted! " << passed << "/" << inputs.size() << " cases passed." << endl; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\ncases = [ ([[1,3],[2,6],[8,10],[15,18]], [[1,6],[8,10],[15,18]]), ([[1,4],[4,5]], [[1,5]]), ([[4,7],[1,4]], [[1,7]]), ([[1,4],[2,3]], [[1,4]]), ([[1,10],[2,9],[3,8]], [[1,10]]), ([[1,2],[3,4],[5,6]], [[1,2],[3,4],[5,6]]), ([[1,5]], [[1,5]]), ([[1,4],[1,4]], [[1,4]]), ([[0,0],[1,2],[2,2]], [[0,0],[1,2]]), ([[2,3],[4,5],[6,7],[8,9],[1,10]], [[1,10]]) ]\npassed = 0\nsol = Solution()\nfor i, (intervals, exp) in enumerate(cases):\n    res = sol.merge(intervals)\n    if res == exp: passed += 1\n    else: print(f"Failed Test Case {i+1}\\nInput: intervals = {intervals}\\nExpected: {exp}\\nActual: {res}"); exit()\nprint(f"Accepted! {passed}/{len(cases)} cases passed.")`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nconst cases = [ {i: [[1,3],[2,6],[8,10],[15,18]], e: [[1,6],[8,10],[15,18]]}, {i: [[1,4],[4,5]], e: [[1,5]]}, {i: [[4,7],[1,4]], e: [[1,7]]}, {i: [[1,4],[2,3]], e: [[1,4]]}, {i: [[1,10],[2,9],[3,8]], e: [[1,10]]}, {i: [[1,2],[3,4],[5,6]], e: [[1,2],[3,4],[5,6]]}, {i: [[1,5]], e: [[1,5]]}, {i: [[1,4],[1,4]], e: [[1,4]]}, {i: [[0,0],[1,2],[2,2]], e: [[0,0],[1,2]]}, {i: [[2,3],[4,5],[6,7],[8,9],[1,10]], e: [[1,10]]} ]; let passed = 0; for(let k=0; k<cases.length; k++) { let res = merge(cases[k].i); if(JSON.stringify(res) === JSON.stringify(cases[k].e)) passed++; else { console.log(\`Failed Test Case \${k+1}\\nInput: intervals = \${JSON.stringify(cases[k].i)}\\nExpected: \${JSON.stringify(cases[k].e)}\\nActual: \${JSON.stringify(res)}\`); process.exit(0); } } console.log(\`Accepted! \${passed}/\${cases.length} cases passed.\`);`;
        }
      }
    } else if (currentSlug === 'pascals-triangle-ii') {
      if (mode === 'run') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nvoid printVec(vector<int>& v) { cout << "["; for(int i=0; i<v.size(); i++) cout << v[i] << (i<v.size()-1 ? "," : ""); cout << "]"; }\nint main() { Solution sol; vector<int> res = sol.getRow(3); cout << "--- Run Code (Example 1) ---\\nInput: rowIndex = 3\\nExpected: [1,3,3,1]\\nActual: "; printVec(res); cout << "\\n"; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\nsol = Solution()\nres = sol.getRow(3)\nprint("--- Run Code (Example 1) ---\\nInput: rowIndex = 3\\nExpected: [1, 3, 3, 1]\\nActual:", res)`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nlet res = getRow(3);\nconsole.log("--- Run Code (Example 1) ---\\nInput: rowIndex = 3\\nExpected: [1,3,3,1]\\nActual:", JSON.stringify(res));`;
        }
      } else if (mode === 'submit') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nvoid printVec(vector<int>& v) { cout << "["; for(int i=0; i<v.size(); i++) cout << v[i] << (i<v.size()-1 ? "," : ""); cout << "]"; }\nint main() { Solution sol; vector<int> inputs = {0, 1, 2, 3, 4, 5, 6, 7}; vector<vector<int>> expected = {{1}, {1,1}, {1,2,1}, {1,3,3,1}, {1,4,6,4,1}, {1,5,10,10,5,1}, {1,6,15,20,15,6,1}, {1,7,21,35,35,21,7,1}}; int passed = 0; for(int i=0; i<inputs.size(); i++) { vector<int> res = sol.getRow(inputs[i]); if(res == expected[i]) passed++; else { cout << "Failed Test Case " << i+1 << "\\nInput: rowIndex = " << inputs[i] << "\\nExpected: "; printVec(expected[i]); cout << "\\nActual: "; printVec(res); cout << "\\n"; return 0; } } cout << "Accepted! " << passed << "/" << inputs.size() << " cases passed." << endl; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\ncases = [(0, [1]), (1, [1,1]), (2, [1,2,1]), (3, [1,3,3,1]), (4, [1,4,6,4,1]), (5, [1,5,10,10,5,1]), (6, [1,6,15,20,15,6,1]), (7, [1,7,21,35,35,21,7,1])]\npassed = 0\nsol = Solution()\nfor i, (r, exp) in enumerate(cases):\n    res = sol.getRow(r)\n    if res == exp: passed += 1\n    else: print(f"Failed Test Case {i+1}\\nInput: rowIndex = {r}\\nExpected: {exp}\\nActual: {res}"); exit()\nprint(f"Accepted! {passed}/{len(cases)} cases passed.")`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nconst cases = [{r:0,e:[1]},{r:1,e:[1,1]},{r:2,e:[1,2,1]},{r:3,e:[1,3,3,1]},{r:4,e:[1,4,6,4,1]},{r:5,e:[1,5,10,10,5,1]},{r:6,e:[1,6,15,20,15,6,1]},{r:7,e:[1,7,21,35,35,21,7,1]}]; let passed = 0; for(let i=0; i<cases.length; i++) { let res = getRow(cases[i].r); if(JSON.stringify(res) === JSON.stringify(cases[i].e)) passed++; else { console.log(\`Failed Test Case \${i+1}\\nInput: rowIndex = \${cases[i].r}\\nExpected: \${JSON.stringify(cases[i].e)}\\nActual: \${JSON.stringify(res)}\`); process.exit(0); } } console.log(\`Accepted! \${passed}/\${cases.length} cases passed.\`);`;
        }
      }
    } else if (currentSlug === 'spiral-matrix-ii') {
      if (mode === 'run') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nvoid printVec(vector<int>& v) { cout << "["; for(int i=0; i<v.size(); i++) cout << v[i] << (i<v.size()-1 ? "," : ""); cout << "]"; }\nvoid print2D(vector<vector<int>>& v) { cout << "["; for(int i=0; i<v.size(); i++) { printVec(v[i]); cout << (i<v.size()-1 ? "," : ""); } cout << "]"; }\nint main() { Solution sol; vector<vector<int>> res = sol.generateMatrix(3); cout << "--- Run Code (Example 1) ---\\nInput: n = 3\\nExpected: [[1,2,3],[8,9,4],[7,6,5]]\\nActual: "; print2D(res); cout << "\\n"; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\nsol = Solution()\nres = sol.generateMatrix(3)\nprint("--- Run Code (Example 1) ---\\nInput: n = 3\\nExpected: [[1, 2, 3], [8, 9, 4], [7, 6, 5]]\\nActual:", res)`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nlet res = generateMatrix(3);\nconsole.log("--- Run Code (Example 1) ---\\nInput: n = 3\\nExpected: [[1,2,3],[8,9,4],[7,6,5]]\\nActual:", JSON.stringify(res));`;
        }
      } else if (mode === 'submit') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nvoid printVec(vector<int>& v) { cout << "["; for(int i=0; i<v.size(); i++) cout << v[i] << (i<v.size()-1 ? "," : ""); cout << "]"; }\nvoid print2D(vector<vector<int>>& v) { cout << "["; for(int i=0; i<v.size(); i++) { printVec(v[i]); cout << (i<v.size()-1 ? "," : ""); } cout << "]"; }\nint main() { Solution sol; vector<int> inputs = {1, 2, 3, 4, 5}; vector<vector<vector<int>>> expected = {{{1}}, {{1,2},{4,3}}, {{1,2,3},{8,9,4},{7,6,5}}, {{1,2,3,4},{12,13,14,5},{11,16,15,6},{10,9,8,7}}, {{1,2,3,4,5},{16,17,18,19,6},{15,24,25,20,7},{14,23,22,21,8},{13,12,11,10,9}}}; int passed = 0; for(int i=0; i<inputs.size(); i++) { vector<vector<int>> res = sol.generateMatrix(inputs[i]); if(res == expected[i]) passed++; else { cout << "Failed Test Case " << i+1 << "\\nInput: n = " << inputs[i] << "\\nExpected: "; print2D(expected[i]); cout << "\\nActual: "; print2D(res); cout << "\\n"; return 0; } } cout << "Accepted! " << passed << "/" << inputs.size() << " cases passed." << endl; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\ncases = [(1, [[1]]), (2, [[1,2],[4,3]]), (3, [[1,2,3],[8,9,4],[7,6,5]]), (4, [[1,2,3,4],[12,13,14,5],[11,16,15,6],[10,9,8,7]]), (5, [[1,2,3,4,5],[16,17,18,19,6],[15,24,25,20,7],[14,23,22,21,8],[13,12,11,10,9]])]\npassed = 0\nsol = Solution()\nfor i, (n, exp) in enumerate(cases):\n    res = sol.generateMatrix(n)\n    if res == exp: passed += 1\n    else: print(f"Failed Test Case {i+1}\\nInput: n = {n}\\nExpected: {exp}\\nActual: {res}"); exit()\nprint(f"Accepted! {passed}/{len(cases)} cases passed.")`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nconst cases = [{n:1,e:[[1]]},{n:2,e:[[1,2],[4,3]]},{n:3,e:[[1,2,3],[8,9,4],[7,6,5]]},{n:4,e:[[1,2,3,4],[12,13,14,5],[11,16,15,6],[10,9,8,7]]},{n:5,e:[[1,2,3,4,5],[16,17,18,19,6],[15,24,25,20,7],[14,23,22,21,8],[13,12,11,10,9]]}]; let passed = 0; for(let i=0; i<cases.length; i++) { let res = generateMatrix(cases[i].n); if(JSON.stringify(res) === JSON.stringify(cases[i].e)) passed++; else { console.log(\`Failed Test Case \${i+1}\\nInput: n = \${cases[i].n}\\nExpected: \${JSON.stringify(cases[i].e)}\\nActual: \${JSON.stringify(res)}\`); process.exit(0); } } console.log(\`Accepted! \${passed}/\${cases.length} cases passed.\`);`;
        }
      }
    } else if (currentSlug === 'rearrange-array-elements-by-sign') {
      if (mode === 'run') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nvoid printVec(vector<int>& v) { cout << "["; for(int i=0; i<v.size(); i++) cout << v[i] << (i<v.size()-1 ? "," : ""); cout << "]"; }\nint main() { Solution sol; vector<int> nums = {3,1,-2,-5,2,-4}; vector<int> res = sol.rearrangeArray(nums); cout << "--- Run Code (Example 1) ---\\nInput: nums = [3,1,-2,-5,2,-4]\\nExpected: [3,-2,1,-5,2,-4]\\nActual: "; printVec(res); cout << "\\n"; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\nsol = Solution()\nres = sol.rearrangeArray([3,1,-2,-5,2,-4])\nprint("--- Run Code (Example 1) ---\\nInput: nums = [3,1,-2,-5,2,-4]\\nExpected: [3, -2, 1, -5, 2, -4]\\nActual:", res)`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nlet res = rearrangeArray([3,1,-2,-5,2,-4]);\nconsole.log("--- Run Code (Example 1) ---\\nInput: nums = [3,1,-2,-5,2,-4]\\nExpected: [3,-2,1,-5,2,-4]\\nActual:", JSON.stringify(res));`;
        }
      } else if (mode === 'submit') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nvoid printVec(vector<int>& v) { cout << "["; for(int i=0; i<v.size(); i++) cout << v[i] << (i<v.size()-1 ? "," : ""); cout << "]"; }\nint main() { Solution sol; vector<vector<int>> inputs = {{3,1,-2,-5,2,-4}, {-1,1}, {1,-1}, {-5,-2,4,8}, {1,2,3,-1,-2,-3}, {-10,-20,-30,10,20,30}, {5,-1,2,-3,8,-9}, {-4,6,-8,2}}; vector<vector<int>> expected = {{3,-2,1,-5,2,-4}, {1,-1}, {1,-1}, {4,-5,8,-2}, {1,-1,2,-2,3,-3}, {10,-10,20,-20,30,-30}, {5,-1,2,-3,8,-9}, {6,-4,2,-8}}; int passed = 0; for(int i=0; i<inputs.size(); i++) { vector<int> inp = inputs[i]; vector<int> res = sol.rearrangeArray(inp); if(res == expected[i]) passed++; else { cout << "Failed Test Case " << i+1 << "\\nInput: nums = "; printVec(inputs[i]); cout << "\\nExpected: "; printVec(expected[i]); cout << "\\nActual: "; printVec(res); cout << "\\n"; return 0; } } cout << "Accepted! " << passed << "/" << inputs.size() << " cases passed." << endl; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\ncases = [([3,1,-2,-5,2,-4], [3,-2,1,-5,2,-4]), ([-1,1], [1,-1]), ([1,-1], [1,-1]), ([-5,-2,4,8], [4,-5,8,-2]), ([1,2,3,-1,-2,-3], [1,-1,2,-2,3,-3]), ([-10,-20,-30,10,20,30], [10,-10,20,-20,30,-30]), ([5,-1,2,-3,8,-9], [5,-1,2,-3,8,-9]), ([-4,6,-8,2], [6,-4,2,-8])]\npassed = 0\nsol = Solution()\nfor i, (nums, exp) in enumerate(cases):\n    res = sol.rearrangeArray(list(nums))\n    if res == exp: passed += 1\n    else: print(f"Failed Test Case {i+1}\\nInput: nums = {nums}\\nExpected: {exp}\\nActual: {res}"); exit()\nprint(f"Accepted! {passed}/{len(cases)} cases passed.")`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nconst cases = [{n:[3,1,-2,-5,2,-4],e:[3,-2,1,-5,2,-4]},{n:[-1,1],e:[1,-1]},{n:[1,-1],e:[1,-1]},{n:[-5,-2,4,8],e:[4,-5,8,-2]},{n:[1,2,3,-1,-2,-3],e:[1,-1,2,-2,3,-3]},{n:[-10,-20,-30,10,20,30],e:[10,-10,20,-20,30,-30]},{n:[5,-1,2,-3,8,-9],e:[5,-1,2,-3,8,-9]},{n:[-4,6,-8,2],e:[6,-4,2,-8]}]; let passed = 0; for(let i=0; i<cases.length; i++) { let res = rearrangeArray([...cases[i].n]); if(JSON.stringify(res) === JSON.stringify(cases[i].e)) passed++; else { console.log(\`Failed Test Case \${i+1}\\nInput: nums = \${JSON.stringify(cases[i].n)}\\nExpected: \${JSON.stringify(cases[i].e)}\\nActual: \${JSON.stringify(res)}\`); process.exit(0); } } console.log(\`Accepted! \${passed}/\${cases.length} cases passed.\`);`;
        }
      }
    } else if (currentSlug === 'house-robber') {
      if (mode === 'run') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nint main() { Solution sol; vector<int> nums = {1,2,3,1}; int res = sol.rob(nums); cout << "--- Run Code (Example 1) ---\\nInput: nums = [1,2,3,1]\\nExpected: 4\\nActual: " << res << "\\n"; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\nsol = Solution()\nres = sol.rob([1,2,3,1])\nprint("--- Run Code (Example 1) ---\\nInput: nums = [1,2,3,1]\\nExpected: 4\\nActual:", res)`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nlet res = rob([1,2,3,1]);\nconsole.log("--- Run Code (Example 1) ---\\nInput: nums = [1,2,3,1]\\nExpected: 4\\nActual:", res);`;
        }
      } else if (mode === 'submit') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nvoid printVec(vector<int>& v) { cout << "["; for(int i=0; i<v.size(); i++) cout << v[i] << (i<v.size()-1 ? "," : ""); cout << "]"; }\nint main() { Solution sol; vector<vector<int>> inputs = {{1,2,3,1}, {2,7,9,3,1}, {0}, {5}, {2,1,1,2}, {1,2}, {10,1,1,10}, {4,1,2,7,5,3,1}}; vector<int> expected = {4, 12, 0, 5, 4, 2, 20, 14}; int passed = 0; for(int i=0; i<inputs.size(); i++) { vector<int> inp = inputs[i]; int res = sol.rob(inp); if(res == expected[i]) passed++; else { cout << "Failed Test Case " << i+1 << "\\nInput: nums = "; printVec(inputs[i]); cout << "\\nExpected: " << expected[i] << "\\nActual: " << res << "\\n"; return 0; } } cout << "Accepted! " << passed << "/" << inputs.size() << " cases passed." << endl; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\ncases = [([1,2,3,1], 4), ([2,7,9,3,1], 12), ([0], 0), ([5], 5), ([2,1,1,2], 4), ([1,2], 2), ([10,1,1,10], 20), ([4,1,2,7,5,3,1], 14)]\npassed = 0\nsol = Solution()\nfor i, (nums, exp) in enumerate(cases):\n    res = sol.rob(list(nums))\n    if res == exp: passed += 1\n    else: print(f"Failed Test Case {i+1}\\nInput: nums = {nums}\\nExpected: {exp}\\nActual: {res}"); exit()\nprint(f"Accepted! {passed}/{len(cases)} cases passed.")`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nconst cases = [{n:[1,2,3,1],e:4},{n:[2,7,9,3,1],e:12},{n:[0],e:0},{n:[5],e:5},{n:[2,1,1,2],e:4},{n:[1,2],e:2},{n:[10,1,1,10],e:20},{n:[4,1,2,7,5,3,1],e:14}]; let passed = 0; for(let i=0; i<cases.length; i++) { let res = rob([...cases[i].n]); if(res === cases[i].e) passed++; else { console.log(\`Failed Test Case \${i+1}\\nInput: nums = \${JSON.stringify(cases[i].n)}\\nExpected: \${cases[i].e}\\nActual: \${res}\`); process.exit(0); } } console.log(\`Accepted! \${passed}/\${cases.length} cases passed.\`);`;
        }
      }
    } else if (currentSlug === 'target-sum') {
      if (mode === 'run') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nint main() { Solution sol; vector<int> nums = {1,1,1,1,1}; int res = sol.findTargetSumWays(nums, 3); cout << "--- Run Code (Example 1) ---\\nInput: nums = [1,1,1,1,1], target = 3\\nExpected: 5\\nActual: " << res << "\\n"; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\nsol = Solution()\nres = sol.findTargetSumWays([1,1,1,1,1], 3)\nprint("--- Run Code (Example 1) ---\\nInput: nums = [1,1,1,1,1], target = 3\\nExpected: 5\\nActual:", res)`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nlet res = findTargetSumWays([1,1,1,1,1], 3);\nconsole.log("--- Run Code (Example 1) ---\\nInput: nums = [1,1,1,1,1], target = 3\\nExpected: 5\\nActual:", res);`;
        }
      } else if (mode === 'submit') {
        if (lang === 'cpp') {
          finalCodeToRun = `${cppHeaders}${code}\nvoid printVec(vector<int>& v) { cout << "["; for(int i=0; i<v.size(); i++) cout << v[i] << (i<v.size()-1 ? "," : ""); cout << "]"; }\nint main() { Solution sol; vector<pair<vector<int>, int>> inputs = {{{1,1,1,1,1}, 3}, {{1}, 1}, {{1}, 2}, {{1,1}, 0}, {{0,0,0,0,0,0,0,0,1}, 1}, {{1,0}, 1}, {{2,1}, 1}, {{1,2,1}, 0}}; vector<int> expected = {5, 1, 0, 2, 256, 2, 1, 2}; int passed = 0; for(int i=0; i<inputs.size(); i++) { vector<int> inp = inputs[i].first; int res = sol.findTargetSumWays(inp, inputs[i].second); if(res == expected[i]) passed++; else { cout << "Failed Test Case " << i+1 << "\\nInput: nums = "; printVec(inputs[i].first); cout << ", target = " << inputs[i].second << "\\nExpected: " << expected[i] << "\\nActual: " << res << "\\n"; return 0; } } cout << "Accepted! " << passed << "/" << inputs.size() << " cases passed." << endl; return 0; }`;
        } else if (lang === 'python') {
          finalCodeToRun = `from typing import List\n${code}\ncases = [([1,1,1,1,1], 3, 5), ([1], 1, 1), ([1], 2, 0), ([1,1], 0, 2), ([0,0,0,0,0,0,0,0,1], 1, 256), ([1,0], 1, 2), ([2,1], 1, 1), ([1,2,1], 0, 2)]\npassed = 0\nsol = Solution()\nfor i, (nums, target, exp) in enumerate(cases):\n    res = sol.findTargetSumWays(list(nums), target)\n    if res == exp: passed += 1\n    else: print(f"Failed Test Case {i+1}\\nInput: nums = {nums}, target = {target}\\nExpected: {exp}\\nActual: {res}"); exit()\nprint(f"Accepted! {passed}/{len(cases)} cases passed.")`;
        } else if (lang === 'javascript') {
          finalCodeToRun = `${code}\nconst cases = [{n:[1,1,1,1,1],t:3,e:5},{n:[1],t:1,e:1},{n:[1],t:2,e:0},{n:[1,1],t:0,e:2},{n:[0,0,0,0,0,0,0,0,1],t:1,e:256},{n:[1,0],t:1,e:2},{n:[2,1],t:1,e:1},{n:[1,2,1],t:0,e:2}]; let passed = 0; for(let i=0; i<cases.length; i++) { let res = findTargetSumWays([...cases[i].n], cases[i].t); if(res === cases[i].e) passed++; else { console.log(\`Failed Test Case \${i+1}\\nInput: nums = \${JSON.stringify(cases[i].n)}, target = \${cases[i].t}\\nExpected: \${cases[i].e}\\nActual: \${res}\`); process.exit(0); } } console.log(\`Accepted! \${passed}/\${cases.length} cases passed.\`);`;
        }
      }
    }

    try {
      const response = await fetch(`${API_URL}/api/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: finalCodeToRun, language: lang, stdin: "" })
      });
      const data = await response.json();

      let finalStatus = data.status;

      if (data.stdout) {
        if (data.stdout.includes('Failed Test Case')) {
          finalStatus = "Wrong Answer";
          data.status = "Wrong Answer";
        } else if (data.stdout.includes('Expected:') && data.stdout.includes('Actual:')) {
          const expectedMatch = data.stdout.match(/Expected:\s*(.*)/);
          const actualMatch = data.stdout.match(/Actual:\s*(.*)/);
          if (expectedMatch && actualMatch) {
            const expStr = expectedMatch[1].replace(/\s+/g, '');
            const actStr = actualMatch[1].replace(/\s+/g, '');
            if (expStr !== actStr) {
              finalStatus = "Wrong Answer";
              data.status = "Wrong Answer";
            }
          }
        }
      }

      // Record solved question in MongoDB Attempt
      if (mode === 'submit' && finalStatus === 'Accepted' && activeAssessment) {
        setSolvedProblems((prev) => new Set(prev).add(currentSlug));
        await fetch(`${API_URL}/api/assessments/mark-solved`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: activeAssessment.code,
            candidateEmail: user.email,
            slug: currentSlug
          })
        });
      }

      setExecutionResult(data);
    } catch (err) {
      setExecutionResult({ status: "Error", error: "Failed to run code." });
    } finally {
      setIsRunning(false);
    }
  };

  if (isCheckingAuth) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#1e1e1e', color: '#fff' }}><h2>Loading...</h2></div>;
  }

  // ==========================================
  // 1. GOOGLE LOGIN SCREEN
  // ==========================================
  if (!user) {
    return (
      <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#0f0f0f', color: '#fff', fontFamily: 'sans-serif' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '20px' }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="18" cy="5" r="3"></circle>
              <circle cx="6" cy="12" r="3"></circle>
              <circle cx="18" cy="19" r="3"></circle>
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
            </svg>
            <h1 style={{ fontSize: '36px', margin: 0, letterSpacing: '1px' }}>GraphNest</h1>
          </div>
          <p style={{ color: '#aaa', marginBottom: '35px', fontSize: '16px' }}>Sign in to enter your technical interview.</p>
          <div style={{ padding: '20px', backgroundColor: '#1e1e1e', borderRadius: '12px', border: '1px solid #333', boxShadow: '0 10px 25px rgba(0,0,0,0.5)' }}>
            <GoogleLogin onSuccess={handleLoginSuccess} onError={() => console.error('Login Failed')} theme="filled_black" shape="pill" text="continue_with" />
          </div>
        </div>
      </GoogleOAuthProvider>
    );
  }

  // ==========================================
  // 2. ENTER INTERVIEW CODE SCREEN (AFTER LOGIN)
  // ==========================================
  if (!activeAssessment) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#0f0f0f', color: '#fff', fontFamily: 'sans-serif', padding: '20px' }}>
        <div style={{ position: 'absolute', top: '20px', right: '30px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <img src={user.picture} alt="Profile" style={{ width: '32px', height: '32px', borderRadius: '50%' }} />
          <span style={{ fontSize: '14px', color: '#ccc' }}>{user.name}</span>
          <button onClick={handleLogout} style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '13px', cursor: 'pointer', textDecoration: 'underline' }}>Logout</button>
        </div>

        <div style={{ width: '100%', maxWidth: '440px', backgroundColor: '#161616', padding: '36px', borderRadius: '12px', border: '1px solid #2d2d2d', boxShadow: '0 15px 35px rgba(0,0,0,0.5)', textAlign: 'center' }}>
          <h1 style={{ fontSize: '26px', margin: '0 0 10px 0' }}>Enter Interview Code</h1>
          <p style={{ color: '#999', fontSize: '14px', marginBottom: '28px', lineHeight: '1.5' }}>
            Enter the unique assessment code provided by your interviewer to unlock your coding test.
          </p>

          <form onSubmit={handleJoinInterview} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <input
              type="text"
              placeholder="e.g., GN-2026"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              style={{
                padding: '14px',
                fontSize: '18px',
                letterSpacing: '2px',
                textAlign: 'center',
                fontFamily: 'monospace',
                backgroundColor: '#0f0f0f',
                color: '#fff',
                border: '1px solid #444',
                borderRadius: '8px',
                outline: 'none'
              }}
            />

            {joinError && <div style={{ color: '#ef4444', fontSize: '13px' }}>{joinError}</div>}

            <button
              type="submit"
              disabled={isJoining}
              style={{
                padding: '14px',
                fontSize: '15px',
                fontWeight: 'bold',
                backgroundColor: isJoining ? '#555' : '#22c55e',
                color: '#000',
                border: 'none',
                borderRadius: '8px',
                cursor: isJoining ? 'not-allowed' : 'pointer'
              }}
            >
              {isJoining ? 'Verifying Code...' : 'Start Interview →'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ==========================================
  // 3. SELECTION RESULT SCREEN
  // ==========================================
  if (finalResult) {
    const isSelected = finalResult.status === 'SELECTED';
    return (
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#0f0f0f', color: '#fff', fontFamily: 'sans-serif', padding: '20px' }}>
        <div style={{ width: '100%', maxWidth: '480px', backgroundColor: '#161616', padding: '40px', borderRadius: '14px', border: `2px solid ${isSelected ? '#22c55e' : '#ef4444'}`, textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '12px' }}>{isSelected ? '🎉' : '📋'}</div>
          <h1 style={{ margin: '0 0 8px 0', color: isSelected ? '#22c55e' : '#ef4444' }}>
            {isSelected ? 'SELECTED' : 'NOT SELECTED'}
          </h1>
          <p style={{ color: '#aaa', fontSize: '14px', marginBottom: '24px' }}>
            {activeAssessment.title} ({activeAssessment.code})
          </p>
          <div style={{ backgroundColor: '#0f0f0f', padding: '18px', borderRadius: '8px', border: '1px solid #2d2d2d', marginBottom: '28px' }}>
            <div style={{ fontSize: '15px', marginBottom: '6px' }}>
              Problems Solved: <strong>{finalResult.solvedCount} / {finalResult.totalQuestions}</strong>
            </div>
            <div style={{ fontSize: '13px', color: '#888' }}>
              Required to Qualify: {finalResult.passingCount}
            </div>
          </div>
          <button
            onClick={() => {
              localStorage.removeItem('graphnest_active_code');
              localStorage.removeItem('graphnest_active_slug');
              localStorage.removeItem(getWarningKey(activeAssessment.code, user.email));
              setActiveAssessment(null);
              setFinalResult(null);
              setProctorWarnings(0);
              setCodeInput('');
            }}
            style={{ padding: '12px 24px', backgroundColor: '#2563eb', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}
          >
            Enter Another Code
          </button>
        </div>
      </div>
    );
  }

  if (!questionData) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#1e1e1e', color: '#fff' }}><h2>Loading assessment questions...</h2></div>;
  }

  // ==========================================
  // 4. MAIN INTERVIEW WORKSPACE
  // ==========================================
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', backgroundColor: '#1e1e1e', color: '#fff', fontFamily: 'sans-serif', overflow: 'hidden' }}>
      <ProctorAgent
        initialWarnings={proctorWarnings}
        onMaxWarnings={async (reason) => {
          alert(`Interview terminated after 7 warnings. Last violation: ${reason}`);
          await handleFinishInterview();
        }}
        onWarningLog={async (log) => {
          if (!activeAssessment || !user) return;
          setProctorWarnings((prev) => {
            const updated = Math.max(prev, log.count);
            localStorage.setItem(getWarningKey(activeAssessment.code, user.email), String(updated));
            return updated;
          });
          try {
            await fetch(`${API_URL}/api/assessments/log-violation`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                code: activeAssessment.code,
                candidateEmail: user.email,
                count: log.count,
                reason: log.reason,
                timestamp: log.timestamp
              })
            });
          } catch (err) {
            console.error('Failed to persist proctoring log:', err);
          }
        }}
      />
      {/* HEADER */}
      <div style={{ padding: '10px 20px', borderBottom: '1px solid #333', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0f0f0f' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="18" cy="5" r="3"></circle>
            <circle cx="6" cy="12" r="3"></circle>
            <circle cx="18" cy="19" r="3"></circle>
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
          </svg>
          <span style={{ fontWeight: 'bold', fontSize: '18px' }}>GraphNest</span>
          <span style={{ fontSize: '12px', padding: '3px 8px', borderRadius: '4px', backgroundColor: '#1f2937', color: '#60a5fa', fontFamily: 'monospace' }}>
            {activeAssessment.code} · {solvedProblems.size}/{problemList.length} Solved
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          {/* LOCKED SERVER TIMER */}
          <div style={{ backgroundColor: '#222', padding: '5px 12px', borderRadius: '6px', border: '1px solid #444', fontFamily: 'monospace', fontSize: '16px', fontWeight: 'bold', color: timeRemaining < 300 ? '#ef4444' : '#fff' }}>
            ⏱ {formatTime(timeRemaining)}
          </div>

          <select value={lang} onChange={(e) => setLang(e.target.value)} style={{ padding: '6px 12px', backgroundColor: '#333', color: '#fff', border: '1px solid #555', borderRadius: '4px' }}>
            <option value="cpp">C++ (GCC)</option>
            <option value="python">Python 3</option>
            <option value="javascript">JavaScript (Node)</option>
          </select>

          <button onClick={() => setIsSidebarOpen(true)} style={{ padding: '6px 12px', backgroundColor: '#2563eb', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
            ☰ Questions ({problemList.length})
          </button>

          <button onClick={handleFinishInterview} style={{ padding: '6px 14px', backgroundColor: '#dc2626', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
            Finish Interview
          </button>
        </div>
      </div>

      {/* SLIDING RIGHT SIDEBAR (ONLY THIS INTERVIEW'S QUESTIONS) */}
      <div style={{ position: 'fixed', top: 0, right: isSidebarOpen ? 0 : '-350px', width: '350px', height: '100vh', backgroundColor: '#141414', borderLeft: '2px solid #333', transition: 'right 0.3s ease-in-out', zIndex: 1000, display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '20px', borderBottom: '1px solid #333', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '18px' }}>{activeAssessment.title}</h2>
          <button onClick={() => setIsSidebarOpen(false)} style={{ background: 'none', border: 'none', color: '#aaa', fontSize: '24px', cursor: 'pointer' }}>✕</button>
        </div>

        <div style={{ padding: '15px', overflowY: 'auto', flex: 1 }}>
          {problemList.map((prob) => (
            <div key={prob.slug} onClick={() => { setCurrentSlug(prob.slug); setIsSidebarOpen(false); }} style={{ padding: '15px', marginBottom: '10px', borderRadius: '6px', cursor: 'pointer', backgroundColor: currentSlug === prob.slug ? '#2c4a3e' : '#222', border: currentSlug === prob.slug ? '1px solid #22c55e' : '1px solid #333', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: currentSlug === prob.slug ? 'bold' : 'normal', display: 'flex', alignItems: 'center', gap: '8px' }}>
                {solvedProblems.has(prob.slug) && <span style={{ color: '#22c55e' }}>✓</span>}
                {prob.title}
              </span>
              <span style={{ fontSize: '12px', padding: '3px 8px', borderRadius: '12px', backgroundColor: prob.difficulty === 'Medium' ? '#713f12' : '#064e3b', color: prob.difficulty === 'Medium' ? '#fbbf24' : '#34d399' }}>{prob.difficulty}</span>
            </div>
          ))}
        </div>
      </div>

      {isSidebarOpen && <div onClick={() => setIsSidebarOpen(false)} style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 999 }} />}

      {/* MAIN WORKSPACE */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <div style={{ width: '40%', padding: '24px', overflowY: 'auto', borderRight: '2px solid #333', backgroundColor: '#141414' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '8px' }}>
            <h1 style={{ fontSize: '24px', margin: 0 }}>{questionData.title}</h1>
            {solvedProblems.has(currentSlug) && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '4px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 'bold', backgroundColor: '#052e16', color: '#4ade80', border: '1px solid #22c55e', whiteSpace: 'nowrap' }}>
                ✓ Solved
              </span>
            )}
          </div>
          <span style={{ display: 'inline-block', padding: '4px 8px', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold', backgroundColor: questionData.difficulty === 'Medium' ? '#713f12' : '#064e3b', color: questionData.difficulty === 'Medium' ? '#fbbf24' : '#34d399', marginBottom: '20px' }}>{questionData.difficulty}</span>
          <p style={{ lineHeight: '1.6', color: '#ddd', whiteSpace: 'pre-line', marginBottom: '24px' }}>{questionData.description}</p>

          {questionData.examples.map((ex) => (
            <div key={ex.id} style={{ marginBottom: '20px' }}>
              <h4 style={{ fontSize: '14px', marginBottom: '6px', color: '#fff' }}>Example {ex.id}:</h4>
              <div style={{ backgroundColor: '#1e1e1e', padding: '12px', borderRadius: '6px', border: '1px solid #2d2d2d', fontFamily: 'monospace', fontSize: '13px' }}>
                <div><span style={{ color: '#888' }}>Input:</span> {ex.input}</div>
                <div><span style={{ color: '#888' }}>Output:</span> {ex.output}</div>
                {ex.explanation && <div><span style={{ color: '#888' }}>Explanation:</span> {ex.explanation}</div>}
              </div>
            </div>
          ))}

          {questionData.constraints && questionData.constraints.length > 0 && (
            <>
              <h3 style={{ marginTop: '24px', fontSize: '16px', borderTop: '1px solid #2d2d2d', paddingTop: '16px' }}>Constraints:</h3>
              <ul style={{ paddingLeft: '20px', color: '#aaa', lineHeight: '1.8' }}>
                {questionData.constraints.map((item, idx) => <li key={idx}><code>{item}</code></li>)}
              </ul>
            </>
          )}
        </div>

        <div style={{ width: '60%', display: 'flex', flexDirection: 'column', height: '100%' }}>
          <div style={{ flex: 1, borderBottom: '2px solid #333' }}>
            <Editor
              height="100%"
              theme="vs-dark"
              language={lang === 'cpp' ? 'cpp' : lang === 'javascript' ? 'javascript' : 'python'}
              value={code}
              onChange={(val) => {
                const updated = val || '';
                setCode(updated);
                if (activeAssessment && currentSlug) {
                  localStorage.setItem(getCodeKey(activeAssessment.code, currentSlug, lang), updated);
                }
              }}
              options={{ minimap: { enabled: false }, fontSize: 14, automaticLayout: true }}
            />
          </div>

          <div style={{ height: '35%', backgroundColor: '#0f0f0f', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 20px', borderBottom: '1px solid #222' }}>
              <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#aaa' }}>Console Logs</span>
              <div>
                <button onClick={() => handleExecute('run')} disabled={isRunning} style={{ backgroundColor: isRunning ? '#555' : '#374151', color: '#fff', border: '1px solid #555', padding: '6px 16px', borderRadius: '4px', fontWeight: 'bold', cursor: isRunning ? 'not-allowed' : 'pointer', marginRight: '10px' }}>Run Code</button>
                <button onClick={() => handleExecute('submit')} disabled={isRunning} style={{ backgroundColor: isRunning ? '#555' : '#15803d', color: '#fff', border: 'none', padding: '6px 16px', borderRadius: '4px', fontWeight: 'bold', cursor: isRunning ? 'not-allowed' : 'pointer' }}>{isRunning ? 'Executing...' : 'Submit'}</button>
              </div>
            </div>

            <div style={{ display: 'flex', flex: 1, padding: '15px', overflow: 'hidden' }}>
              <div style={{ width: '100%', backgroundColor: '#141414', borderRadius: '4px', padding: '10px', overflowY: 'auto', border: '1px solid #222' }}>
                {executionResult ? (
                  <div>
                    <div style={{ fontWeight: 'bold', color: executionResult.status === 'Accepted' ? '#22c55e' : '#ef4444', marginBottom: '8px' }}>Result: {executionResult.status}</div>
                    {executionResult.stdout && <pre style={{ margin: '4px 0', fontFamily: 'monospace', color: executionResult.stdout.includes('Failed') || executionResult.status === 'Wrong Answer' ? '#ef4444' : '#22c55e', whiteSpace: 'pre-wrap' }}>{executionResult.stdout}</pre>}
                    {executionResult.error && <div><span style={{ fontSize: '12px', color: '#ef4444' }}>Compiler Trace:</span><pre style={{ margin: '4px 0', fontFamily: 'monospace', color: '#ef4444', whiteSpace: 'pre-wrap' }}>{executionResult.error}</pre></div>}
                  </div>
                ) : <span style={{ color: '#555', fontSize: '13px', fontFamily: 'monospace' }}>Click "Run Code" or "Submit".</span>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}