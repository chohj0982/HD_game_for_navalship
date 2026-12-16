import { dockQuizBank } from '../missions.js'

export const quizBonus = 3

export function drawQuizzes(previous = [], random = Math.random) {
  return dockQuizBank.map((pool, stage) => {
    const available = pool.filter((question) => question.id !== previous[stage]?.id)
    const question = available[Math.floor(random() * available.length)]
    const choices = question.choices.map((text, index) => ({ text, value: String(index) }))
    for (let i = choices.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1))
      const choice = choices[i]
      choices[i] = choices[j]
      choices[j] = choice
    }
    return { ...question, choices, answer: String(question.answer) }
  })
}
