import { Experience } from '../types'

export const experiences: Experience[] = [
  {
    id: '3',
    company: 'Amazon Web Services',
    position: 'Software Development Engineer Intern',
    location: 'Bellevue, WA',
    startDate: 'Sep. 2026',
    endDate: 'Nov. 2026',
    description: 'AWS Agentic AI (AWS Quick): built the automated quality gate and evaluation engine behind releases of an AI agent builder.',
    achievements: [
      'Designed and shipped an automated regression gate for an AI agent platform, replacing manual sign-off with a quality bar enforced on every release: each deployment evaluates the agent builder end to end against 34 real-world workflows and stops the release before the next stage if agent quality slips',
      "Built a cloud-native evaluation engine on AWS (Fargate, Step Functions, S3) that simulates a realistic user conversation for each workflow, builds a live agent, and grades it with an LLM judge, also measuring conversation time, turns to build, and ChatBuilder's behaviour across the full conversation and its tool calls; now the foundation of an evaluation-as-a-service platform for the AWS Agentic AI org, adopted by 3 teams",
      'Designed a flake-resistant regression rule that compares each check against the last 5 trusted runs and counts only steadily passing checks, so the gate blocks a release only on strong evidence and flaky workflows are filtered out without developer time',
    ],
    technologies: ['AWS Fargate', 'Step Functions', 'S3', 'LLM Evaluation', 'AI Agents', 'CI/CD'],
  },
  {
    id: '2',
    company: 'Capital One',
    position: 'Software Engineering Intern',
    location: 'McLean, VA',
    startDate: 'Jun. 2026',
    endDate: 'Aug. 2026',
    description: 'Built a production backend endpoint for a Capital One mobile surface serving 2.5M daily users.',
    achievements: [
      'Shipped a production TypeScript/AWS Lambda endpoint for a Capital One mobile surface serving 2.5M daily users, collapsing 12 months of paginated transaction data into a single response across three derived views',
      'Engineered a subscription-cadence detector classifying weekly-to-annual recurring charges via gap-tolerance banding; resolved precision and tie-break bugs producing false price-change signals',
      'Owned the API contract with the server-driven UI team to eliminate client-side transformation; deployed via AWS CDK with ~3,200 lines of unit, Pact contract, and E2E tests',
    ],
    technologies: ['TypeScript', 'AWS Lambda', 'AWS CDK', 'Pact', 'E2E Testing'],
  },
  {
    id: '1',
    company: 'Honeywell',
    position: 'Software Engineering Intern',
    location: 'Fort Mill, SC',
    startDate: 'Jun. 2025',
    endDate: 'Aug. 2025',
    description: 'Collaborated with senior engineers to optimize critical systems and enhance mobile applications.',
    achievements: [
      'Created optimized TSPL Parser, improving execution time from 4.5 seconds to 150ms for 1000 commands (96.67% improvement)',
      'Built comprehensive C++ testing framework with automated validation, catching 15+ edge cases and preventing production crashes',
      'Enhanced Print Set MC Android app by implementing hardware compatibility for 3 new printers, improving connection reliability and reducing setup confusion',
    ],
    technologies: ['C++', 'Android', 'Kotlin', 'Testing', 'Java'],
  },
]

