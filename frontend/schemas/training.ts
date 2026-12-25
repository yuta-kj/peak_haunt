import { z } from "zod"

export const trainingLogSchema = z.object({
  profile_id: z.number().int("プロフィールを選択してください").positive(),
  exercise: z.string().min(1, "種目を入力してください").max(100),
  sets: z.number().int("整数を入力してください").min(1),
  reps: z.number().int("整数を入力してください").min(1),
  weight_kg: z.number().min(0),
  memo: z.string().optional(),
})

export type TrainingLogFormValues = z.infer<typeof trainingLogSchema>
