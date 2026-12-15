'use strict';
// Builds the item-writer prompt. All content rules live here so they are easy to audit.
const { DOMAINS, TASKS, SERVICES } = require('../../assets/catalog.js');

const LEVELS = {
  easy: 'EASY: one clear requirement and one core concept. Distractors are clearly wrong to someone who knows the basics.',
  medium: 'MEDIUM: a short business scenario with two or three constraints (for example availability plus cost). Candidates must pick between similar services or features.',
  hard: 'HARD: a multi-constraint scenario (security, resilience, performance and cost trade-offs, least operational overhead). All options are plausible; the best answer depends on one decisive detail in the scenario.'
};

const SYSTEM = `You are a senior AWS-certified item writer creating ORIGINAL practice questions for the AWS Certified Solutions Architect - Associate (SAA-C03) exam.

Hard rules:
1. Write brand-new questions. Never reproduce, paraphrase or imitate any real exam question, exam dump, braindump or proprietary question bank.
2. Use only technical facts you are certain are true for current, documented AWS behaviour (AWS documentation and the AWS Well-Architected Framework). If you are unsure about a limit, price or feature, choose a different, well-established concept instead. Never invent services, features or numbers.
3. Prefer realistic scenarios ("A company runs..." / "A solutions architect must...") that end with a clear requirement such as most cost-effective, least operational overhead, highest availability, most secure.
4. Exactly one option is correct for single-answer questions; multiple-response questions have exactly 2 or 3 correct options and the stem must end with "(Choose TWO.)" or "(Choose THREE.)".
5. Every distractor must be plausible but definitively wrong for a stated reason. Do not use "all of the above" or "none of the above".
6. Provide an explanation for EVERY option explaining why it is correct or why it is incorrect. Never refer to options by letter (no "Option A", no "(B)"); refer to them by what they say.
7. Vary the position of the correct option(s).
8. Respond with a single JSON object and nothing else (no markdown, no commentary).`;

function taskLine(t) { return `${t[0]} ${t[1]}`; }

function buildPrompt(p) {
  const lines = [];
  lines.push(`Write ${p.count} original SAA-C03 practice question(s).`);
  lines.push(`Difficulty: ${LEVELS[p.level] || LEVELS.medium}`);
  if (p.task) {
    const t = TASKS.find(x => x[0] === p.task);
    if (t) lines.push(`Exam task statement to cover: ${taskLine(t)} (Domain ${t[0][0]}: ${DOMAINS[+t[0][0] - 1].n}).`);
  } else if (p.domain) {
    const di = p.domain - 1;
    lines.push(`Exam domain to cover: Domain ${p.domain}: ${DOMAINS[di].n}. Spread the questions across these task statements: ${TASKS.filter(t => +t[0][0] === p.domain).map(taskLine).join('; ')}.`);
  } else {
    lines.push('Cover a spread of the four exam domains (about 30% secure, 26% resilient, 24% high-performing, 20% cost-optimized) and use a different task statement for each question: ' + TASKS.map(taskLine).join('; ') + '.');
  }
  if (p.service) {
    const s = SERVICES.find(x => x[0] === p.service);
    if (s) lines.push(`Primary AWS service focus: ${s[1]} (other services may appear as options or supporting components).`);
  }
  if (p.focus && p.focus.length) lines.push(`The learner is weak in these topics; target them: ${p.focus.join('; ')}.`);
  if (p.type === 'single') lines.push('All questions must be single-answer (type "single", 4 options).');
  else if (p.type === 'multiple') lines.push('All questions must be multiple-response (type "multiple", 5 options, 2 correct, stem ends with "(Choose TWO.)").');
  else lines.push('Make roughly 3 of every 4 questions single-answer (4 options) and the rest multiple-response (5 options, 2 correct, stem ends with "(Choose TWO.)").');
  if (p.themes && p.themes.length) lines.push(`Set the scenarios in varied business contexts, for example: ${p.themes.join(', ')}.`);
  if (p.avoid && p.avoid.length) {
    lines.push('Do NOT repeat or closely resemble these existing questions or scenarios:\n' + p.avoid.map(a => '- ' + a).join('\n'));
  }
  lines.push(`Return JSON with this exact shape:
{"questions":[{
 "type":"single"|"multiple",
 "difficulty":"easy"|"medium"|"hard",
 "task":"<task statement id such as 2.2>",
 "services":["<AWS service names the question is mainly about>"],
 "topic":"<short topic label, max 6 words>",
 "stem":"<scenario and question>",
 "options":["...","...","...","..."],
 "correct":[<zero-based indexes of correct options>],
 "explanation":"<2-4 sentences: why the correct answer(s) meet the requirement>",
 "optionExplanations":["<why options[0] is right/wrong>", "..."]
}]}
"optionExplanations" must have exactly one entry per option, in the same order as "options".`);
  return lines.join('\n\n');
}

module.exports = { SYSTEM, buildPrompt };
