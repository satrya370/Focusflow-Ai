const fs = require('fs');

// ============================================================================
// WORKER 1 FIXES
// ============================================================================

// Bug #1a - TaskDetail.jsx: Replace Link wrapper with navigate(-1)
console.log('\n[Worker 1] Bug #1a: TaskDetail.jsx back button...');
let taskDetail = fs.readFileSync('src/pages/TaskDetail.jsx', 'utf8');
taskDetail = taskDetail.replace(
  /          <Link to="\/tasks">\n            <Button variant="ghost">\n              <ArrowLeft className="w-4 h-4 mr-1" \/>\n              Kembali\n            <\/Button>\n          <\/Link>/,
  `          <Button variant="ghost" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-4 h-4 mr-1" />
            Kembali
          </Button>`
);
fs.writeFileSync('src/pages/TaskDetail.jsx', taskDetail);
console.log('✓ TaskDetail.jsx fixed');

// Bug #1b - TaskTimerWorkflow.jsx
console.log('\n[Worker 1] Bug #1b: TaskTimerWorkflow.jsx back button...');
let workflow = fs.readFileSync('src/pages/TaskTimerWorkflow.jsx', 'utf8');
workflow = workflow.replace(
  'import { useParams, Link } from "react-router-dom";',
  'import { useParams, Link, useNavigate } from "react-router-dom";'
);
workflow = workflow.replace(
  'export default function TaskTimerWorkflow() {\n  const { taskId } = useParams();',
  'export default function TaskTimerWorkflow() {\n  const { taskId } = useParams();\n  const navigate = useNavigate();'
);
workflow = workflow.replace(
  /        <Link to={`\/tasks\/\$\{taskId\}`}>\n          <Button variant="ghost">\n            <ArrowLeft className="w-4 h-4 mr-1" \/>\n            Kembali\n          <\/Button>\n        <\/Link>/,
  `          <Button variant="ghost" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-4 h-4 mr-1" />
            Kembali
          </Button>`
);
fs.writeFileSync('src/pages/TaskTimerWorkflow.jsx', workflow);
console.log('✓ TaskTimerWorkflow.jsx fixed');

// Bug #2 - Tasks.jsx
console.log('\n[Worker 1] Bug #2: Tasks.jsx undefined variable...');
let tasks = fs.readFileSync('src/pages/Tasks.jsx', 'utf8');
tasks = tasks.replace(
  'export default function Tasks() {\n  const navigate = useNavigate();',
  'export default function Tasks() {\n  const navigate = useNavigate();\n  const { taskId: activeSessionTaskId } = useTimerStore();'
);
fs.writeFileSync('src/pages/Tasks.jsx', tasks);
console.log('✓ Tasks.jsx fixed');

// Bug #3 - Card component
console.log('\n[Worker 1] Bug #3: Card component title prop...');
let ui = fs.readFileSync('src/components/ui/index.jsx', 'utf8');
ui = ui.replace(
  'export function Card({ children, className = "", padding = true }) {',
  'export function Card({ children, className = "", padding = true, title }) {'
);
ui = ui.replace(
  /      \{children\}\n    <\/div>\n  \);\n\}/,
  `      {title && (
        <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-3">
          {title}
        </h2>
      )}
      {children}
    </div>
  );`
);
fs.writeFileSync('src/components/ui/index.jsx', ui);
console.log('✓ Card component fixed');

// ============================================================================
// WORKER 2 FIXES
// ============================================================================

// Bug #4 - SubtaskBreakPrompt
console.log('\n[Worker 2] Bug #4: SubtaskBreakPrompt dynamic break minutes...');
let breakPrompt = fs.readFileSync('src/features/tasks/components/SubtaskBreakPrompt.jsx', 'utf8');
breakPrompt = breakPrompt.replace(
  /export function SubtaskBreakPrompt\(\{\n  isOpen,\n  onClose,\n  completedSubtask,\n  nextSubtask,\n  actualMinutes,\n  plannedMinutes,\n  onStartBreak,\n  onStartNext,\n  onFinish,\n\}\)/,
  `export function SubtaskBreakPrompt({
  isOpen,
  onClose,
  completedSubtask,
  nextSubtask,
  actualMinutes,
  plannedMinutes,
  onStartBreak,
  onStartNext,
  onFinish,
  breakMinutes = 5,
})`
);
breakPrompt = breakPrompt.replace('Istirahat Dulu (5 menit)', 'Istirahat Dulu ({breakMinutes} menit)');
fs.writeFileSync('src/features/tasks/components/SubtaskBreakPrompt.jsx', breakPrompt);
console.log('✓ SubtaskBreakPrompt fixed');

// Bug #5 - SubtaskRatingModal typo
console.log('\n[Worker 2] Bug #5: SubtaskRatingModal typo...');
let ratingModal = fs.readFileSync('src/features/tasks/components/SubtaskRatingModal.jsx', 'utf8');
ratingModal = ratingModal.replace('menyelesakan', 'menyelesaikan');
fs.writeFileSync('src/features/tasks/components/SubtaskRatingModal.jsx', ratingModal);
console.log('✓ SubtaskRatingModal typo fixed');

// Bug #6 - SubtaskBreakPrompt terminology
console.log('\n[Worker 2] Bug #6: SubtaskBreakPrompt terminology...');
breakPrompt = fs.readFileSync('src/features/tasks/components/SubtaskBreakPrompt.jsx', 'utf8');
breakPrompt = breakPrompt.replace('title="Subtask Selesai!"', 'title="Sub-tugas Selesai!"');
breakPrompt = breakPrompt.replace('Lanjut ke Subtask Berikutnya', 'Lanjut ke Sub-tugas Berikutnya');
fs.writeFileSync('src/features/tasks/components/SubtaskBreakPrompt.jsx', breakPrompt);
console.log('✓ Terminology fixed to "Sub-tugas"');

// Bug #4 (continued) - TaskTimerWorkflow pass breakMinutes
console.log('\n[Worker 2] Bug #4 (continued): TaskTimerWorkflow pass breakMinutes prop...');
workflow = fs.readFileSync('src/pages/TaskTimerWorkflow.jsx', 'utf8');
workflow = workflow.replace(
  /plannedMinutes=\{completedInfo\?\.\s*plannedMinutes\}\n        onStartBreak=\{handleStartBreak\}/,
  `plannedMinutes={completedInfo?.plannedMinutes}
        breakMinutes={timerConfig?.shortBreakMinutes || 5}
        onStartBreak={handleStartBreak}`
);
fs.writeFileSync('src/pages/TaskTimerWorkflow.jsx', workflow);
console.log('✓ TaskTimerWorkflow passes breakMinutes prop');

console.log('\n✅ All 7 bugs fixed successfully!\n');
