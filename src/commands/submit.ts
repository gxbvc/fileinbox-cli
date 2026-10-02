import { Command } from "commander";
import fs from "fs";
import path from "path";
import mime from "mime-types";
import { apiGetPublic, apiPostMultipart } from "../api.js";
import { success, error } from "../output.js";

interface Question {
  id: string;
  type: string;
  title: string;
  required: boolean;
}

function findQuestion(
  questions: Question[],
  key: string
): Question | undefined {
  // Try exact ID match first
  const byId = questions.find((q) => q.id === key);
  if (byId) return byId;

  // Try case-insensitive title match
  const lower = key.toLowerCase();
  return questions.find((q) => q.title.toLowerCase().includes(lower));
}

export function registerSubmitCommand(program: Command) {
  program
    .command("submit")
    .description("Submit files and answers to a page")
    .argument("<slug>", "Page slug")
    .option(
      "--answer <key=value...>",
      "Answer in question_id=value or Title=value format",
      (val: string, prev: string[]) => {
        prev.push(val);
        return prev;
      },
      [] as string[]
    )
    .option(
      "--file <path...>",
      "File to upload (or question_id=path)",
      (val: string, prev: string[]) => {
        prev.push(val);
        return prev;
      },
      [] as string[]
    )
    .option("--access-code <code>", "Access code (if page requires one)")
    .action(async (slug, opts) => {
      // 1. Fetch the page's questions (public, no token needed)
      const pageResult = await apiGetPublic(`/pages/${slug}/submissions/new`, {
        access_code: opts.accessCode,
      });
      const questions: Question[] = pageResult.data.questions || [];

      const fileQuestions = questions.filter((q) => q.type === "files");
      const textQuestions = questions.filter((q) => q.type !== "files");

      // 2. Build FormData
      const formData = new FormData();

      // Process answers
      for (const answerStr of opts.answer as string[]) {
        const eqIdx = answerStr.indexOf("=");
        if (eqIdx === -1) error(`Invalid answer format: "${answerStr}". Use key=value`);
        const key = answerStr.slice(0, eqIdx);
        const value = answerStr.slice(eqIdx + 1);

        const q = findQuestion(textQuestions, key);
        if (!q) {
          error(
            `No matching question for "${key}". Available: ${textQuestions
              .map((q) => `${q.id} ("${q.title}")`)
              .join(", ")}`
          );
        }
        formData.append(`answers[${q.id}]`, value);
      }

      // Process files
      const filesByQuestion: Record<string, string[]> = {};

      for (const fileArg of opts.file as string[]) {
        const eqIdx = fileArg.indexOf("=");
        let questionId: string;
        let filePath: string;

        if (eqIdx !== -1 && !fileArg.slice(0, eqIdx).includes("/")) {
          // question_id=path format
          const key = fileArg.slice(0, eqIdx);
          filePath = fileArg.slice(eqIdx + 1);
          const q = findQuestion(fileQuestions, key);
          if (!q) {
            error(
              `No matching file question for "${key}". Available: ${fileQuestions
                .map((q) => `${q.id} ("${q.title}")`)
                .join(", ")}`
            );
          }
          questionId = q.id;
        } else {
          // Auto-map: use the only file question
          filePath = fileArg;
          if (fileQuestions.length === 0) {
            error("No file questions found on this page");
          }
          if (fileQuestions.length > 1) {
            error(
              `Multiple file questions found. Use question_id=path format. Available: ${fileQuestions
                .map((q) => `${q.id} ("${q.title}")`)
                .join(", ")}`
            );
          }
          questionId = fileQuestions[0].id;
        }

        if (!fs.existsSync(filePath)) {
          error(`File not found: ${filePath}`);
        }

        if (!filesByQuestion[questionId]) filesByQuestion[questionId] = [];
        filesByQuestion[questionId].push(filePath);
      }

      // Append files to formData
      for (const [questionId, paths] of Object.entries(filesByQuestion)) {
        for (const filePath of paths) {
          const absPath = path.resolve(filePath);
          const filename = path.basename(absPath);
          const contentType = mime.lookup(absPath) || "application/octet-stream";
          const fileBuffer = fs.readFileSync(absPath);
          const blob = new Blob([fileBuffer], { type: contentType });
          formData.append(`files[${questionId}][]`, blob, filename);
        }
      }

      // Access code
      if (opts.accessCode) {
        formData.append("access_code", opts.accessCode);
      }

      // 3. Submit
      const result = await apiPostMultipart(
        `/pages/${slug}/submissions`,
        formData,
        false
      );
      success(result);
    });
}
