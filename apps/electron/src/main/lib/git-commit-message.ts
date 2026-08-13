/** Git 提交信息生成的稳定提示词和模型输出清理逻辑。 */
export const GIT_COMMIT_MESSAGE_PROMPT = `请根据本次代码改动生成一条高质量的 Git commit message，严格使用 Conventional Commits 规范（格式为 <type>(<scope>): <subject>，scope 不明确时可省略），type 仅可从 feat、fix、refactor、perf、style、docs、chore、build、test 中选择最合适的一项，标题使用简体中文准确概括本次提交最核心的改动，保持简洁、专业、自然，避免 AI 腔、口语化和空泛表述（如“优化代码”“修复一些问题”），尽量体现“做了什么 + 作用对象 + 结果/目的”，scope 仅在模块边界明确时使用且尽量简短，如果改动较复杂可在标题下补充 1 段简短说明或 3-5 条 bullet 说明关键变更点，正文只补充标题未覆盖的重要实现、影响范围、兼容性处理、依赖调整或原因，不重复标题、不写套话、不使用 emoji，最终只输出 commit message，不要附加任何解释。`

export function cleanCommitMessage(value: string): string | null {
  const cleaned = value.trim().replace(/^```(?:text|markdown)?\s*/i, '').replace(/\s*```$/, '').trim()
  return cleaned || null
}
