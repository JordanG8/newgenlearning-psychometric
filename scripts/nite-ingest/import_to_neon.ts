import { readFileSync } from "node:fs";
import { z } from "zod";
import { getDb } from "../../src/lib/db";
import {
  conversionTables,
  niteExams,
  questionAssets,
  questionClusters,
  questions,
} from "../../src/lib/db/schema";

const AssetSchema = z.object({
  id: z.string().min(1),
  mimeType: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  dataBase64: z.string().min(1),
  pageNumber: z.number().int().positive(),
});

const ClusterSchema = z.object({
  id: z.string().min(1),
  domain: z.enum(["verbal", "quantitative"]),
  clusterType: z.enum(["reading_passage", "chart_inference"]),
  chapterNumber: z.number().int().positive(),
  pageNumber: z.number().int().positive(),
  titleHe: z.string().min(1),
  bodyHe: z.string(),
  assetId: z.string().nullable().optional(),
});

const QuestionSchema = z.object({
  id: z.string().min(1),
  clusterId: z.string().nullable().optional(),
  domain: z.enum(["verbal", "quantitative"]),
  subtopic: z.enum([
    "analogies",
    "sentence_completion",
    "logic_inference",
    "reading_comprehension",
    "algebra",
    "geometry",
    "word_problems",
    "chart_inference",
    "arithmetic_properties",
    "essay",
  ]),
  chapterNumber: z.number().int().min(0),
  questionNumber: z.number().int().min(0),
  pageNumber: z.number().int().positive(),
  difficultyTier: z.enum(["easy", "medium", "hard"]),
  stemHe: z.string().min(1),
  options: z.tuple([z.string(), z.string(), z.string(), z.string()]).nullable(),
  correctOption: z.number().int().min(1).max(4).nullable(),
  assetId: z.string().nullable().optional(),
  qaVerified: z.boolean().default(false),
  qaNotes: z.string().nullable().optional(),
});

const ConversionRowSchema = z.object({
  domain: z.enum(["verbal", "quantitative", "general"]),
  rawScore: z.number().int().min(0),
  scaledScore: z.number().int().min(50).max(800),
});

const ExamPayloadSchema = z.object({
  exam: z.object({
    id: z.string().min(1),
    titleHe: z.string().min(1),
    term: z.string().min(1),
    year: z.number().int().min(2000).max(2035),
    pdfUrl: z.string().url(),
    totalPages: z.number().int().positive(),
    ingestionStatus: z.enum(["pilot", "partial", "verified"]),
  }),
  assets: z.array(AssetSchema).default([]),
  clusters: z.array(ClusterSchema).default([]),
  questions: z.array(QuestionSchema).min(1),
  conversionRows: z.array(ConversionRowSchema).default([]),
});

async function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error("Usage: tsx scripts/nite-ingest/import_to_neon.ts <exam-json-path>");
    process.exit(1);
  }

  const raw = JSON.parse(readFileSync(filePath, "utf8"));
  const parsed = ExamPayloadSchema.parse(raw);
  const db = getDb();

  await db
    .insert(niteExams)
    .values({
      id: parsed.exam.id,
      titleHe: parsed.exam.titleHe,
      term: parsed.exam.term,
      year: parsed.exam.year,
      pdfUrl: parsed.exam.pdfUrl,
      totalPages: parsed.exam.totalPages,
      ingestionStatus: parsed.exam.ingestionStatus,
    })
    .onConflictDoUpdate({
      target: niteExams.id,
      set: {
        titleHe: parsed.exam.titleHe,
        term: parsed.exam.term,
        year: parsed.exam.year,
        pdfUrl: parsed.exam.pdfUrl,
        totalPages: parsed.exam.totalPages,
        ingestionStatus: parsed.exam.ingestionStatus,
      },
    });

  for (const asset of parsed.assets) {
    await db
      .insert(questionAssets)
      .values({
        id: asset.id,
        examId: parsed.exam.id,
        mimeType: asset.mimeType,
        width: asset.width,
        height: asset.height,
        dataBase64: asset.dataBase64,
        pageNumber: asset.pageNumber,
      })
      .onConflictDoUpdate({
        target: questionAssets.id,
        set: {
          mimeType: asset.mimeType,
          width: asset.width,
          height: asset.height,
          dataBase64: asset.dataBase64,
          pageNumber: asset.pageNumber,
        },
      });
  }

  for (const cluster of parsed.clusters) {
    await db
      .insert(questionClusters)
      .values({
        id: cluster.id,
        examId: parsed.exam.id,
        domain: cluster.domain,
        clusterType: cluster.clusterType,
        chapterNumber: cluster.chapterNumber,
        pageNumber: cluster.pageNumber,
        titleHe: cluster.titleHe,
        bodyHe: cluster.bodyHe,
        assetId: cluster.assetId ?? null,
      })
      .onConflictDoUpdate({
        target: questionClusters.id,
        set: {
          domain: cluster.domain,
          clusterType: cluster.clusterType,
          chapterNumber: cluster.chapterNumber,
          pageNumber: cluster.pageNumber,
          titleHe: cluster.titleHe,
          bodyHe: cluster.bodyHe,
          assetId: cluster.assetId ?? null,
        },
      });
  }

  for (const q of parsed.questions) {
    await db
      .insert(questions)
      .values({
        id: q.id,
        examId: parsed.exam.id,
        clusterId: q.clusterId ?? null,
        domain: q.domain,
        subtopic: q.subtopic,
        chapterNumber: q.chapterNumber,
        questionNumber: q.questionNumber,
        pageNumber: q.pageNumber,
        difficultyTier: q.difficultyTier,
        stemHe: q.stemHe,
        optionsJson: q.options,
        correctOption: q.correctOption,
        assetId: q.assetId ?? null,
        qaVerified: q.qaVerified,
        qaNotes: q.qaNotes ?? null,
      })
      .onConflictDoUpdate({
        target: questions.id,
        set: {
          clusterId: q.clusterId ?? null,
          domain: q.domain,
          subtopic: q.subtopic,
          chapterNumber: q.chapterNumber,
          questionNumber: q.questionNumber,
          pageNumber: q.pageNumber,
          difficultyTier: q.difficultyTier,
          stemHe: q.stemHe,
          optionsJson: q.options,
          correctOption: q.correctOption,
          assetId: q.assetId ?? null,
          qaVerified: q.qaVerified,
          qaNotes: q.qaNotes ?? null,
        },
      });
  }

  for (const row of parsed.conversionRows) {
    await db
      .insert(conversionTables)
      .values({
        examId: parsed.exam.id,
        domain: row.domain,
        rawScore: row.rawScore,
        scaledScore: row.scaledScore,
      })
      .onConflictDoUpdate({
        target: [conversionTables.examId, conversionTables.domain, conversionTables.rawScore],
        set: {
          scaledScore: row.scaledScore,
        },
      });
  }

  console.log(
    JSON.stringify({
      importedExam: parsed.exam.id,
      assets: parsed.assets.length,
      clusters: parsed.clusters.length,
      questions: parsed.questions.length,
      conversionRows: parsed.conversionRows.length,
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
