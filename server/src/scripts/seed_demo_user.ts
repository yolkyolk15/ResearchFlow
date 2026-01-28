
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const email = 'yolkyolk@666.com';
  const password = 'yolkyolk';
  const hashedPassword = await bcrypt.hash(password, 10);

  // 1. Check if user exists and delete if so (to allow re-running)
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    console.log(`User ${email} exists. Deleting...`);
    // Delete related data first due to foreign keys (though cascade might handle it, let's be safe/explicit or rely on cascade if configured)
    // Prisma schema usually handles cascade delete if configured. 
    // In schema.prisma:
    // SubmissionRecord -> Paper (onDelete: Cascade)
    // Paper -> User (No cascade defined in the snippet I saw? Let's check. 
    // Actually, usually we need to delete children first if cascade isn't set.)
    
    // Let's just delete the user. If it fails, I'll delete children manually.
    // Ideally, we should clean up everything for this user.
    
    // Deleting projects
    await prisma.project.deleteMany({ where: { userId: existingUser.id } });
    
    // Deleting papers (and their submission records via cascade or manual)
    // SubmissionRecord has onDelete: Cascade in schema snippet I saw?
    // "paper Paper @relation(fields: [paperId], references: [id], onDelete: Cascade)" -> Yes.
    await prisma.paper.deleteMany({ where: { userId: existingUser.id } });

    await prisma.journalSelection.deleteMany({ where: { userId: existingUser.id } });

    await prisma.user.delete({ where: { id: existingUser.id } });
    console.log('Old user deleted.');
  }

  // 2. Create User
  console.log('Creating new user...');
  const user = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      name: 'Dr. Yolk',
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Yolk', // Random avatar
    },
  });
  console.log(`User created: ${user.id}`);

  // 3. Insert Published Papers
  console.log('Seeding Published Papers...');
  await prisma.paper.create({
    data: {
      userId: user.id,
      title: 'Effects of High-Intensity Interval Training on VO2max in Elite Cyclists',
      authors: 'Dr. Yolk, Smith J., Doe A.',
      journal: 'British Journal of Sports Medicine',
      status: 'PUBLISHED',
      year: 2024,
      month: 1,
      if: 18.47,
      quartile: 'Q1',
      casQuartile: '1区',
      authorRole: 'FIRST',
      publicationType: 'JOURNAL',
    },
  });

  await prisma.paper.create({
    data: {
      userId: user.id,
      title: 'Biomechanics of ACL Injury in Female Soccer Players: A Systematic Review',
      authors: 'Johnson L., Dr. Yolk',
      journal: 'Sports Medicine',
      status: 'PUBLISHED',
      year: 2023,
      month: 5,
      if: 11.14,
      quartile: 'Q1',
      casQuartile: '1区',
      authorRole: 'CORRESPONDING',
      publicationType: 'JOURNAL',
    },
  });

  await prisma.paper.create({
    data: {
      userId: user.id,
      title: '我国青少年体质健康促进政策的演进与展望',
      authors: 'Dr. Yolk, 李四',
      journal: '体育科学',
      status: 'PUBLISHED',
      year: 2023,
      month: 9,
      casQuartile: '1区', // CSSCI usually mapped to high tier
      chineseCore: 'CSSCI, 北大核心',
      authorRole: 'FIRST',
      publicationType: 'JOURNAL',
    },
  });

  await prisma.paper.create({
    data: {
      userId: user.id,
      title: 'Real-time Fatigue Monitoring using Wearable Sensors',
      authors: 'Wang X., Dr. Yolk, Lee K.',
      journal: 'IEEE International Conference on Biomedical Engineering',
      status: 'PUBLISHED',
      year: 2023,
      month: 11,
      publicationType: 'CONFERENCE',
      authorRole: 'CO_FIRST',
    },
  });

  // 4. Insert Under Review Papers
  console.log('Seeding Under Review Papers...');
  const ur1 = await prisma.paper.create({
    data: {
      userId: user.id,
      title: 'Nutritional Strategies for Recovery after Marathon Running',
      authors: 'Dr. Yolk, Brown C.',
      journal: 'Journal of Sports Sciences',
      status: 'UNDER_REVIEW',
      authorRole: 'FIRST_CORRESPONDING',
      publicationType: 'JOURNAL',
      history: {
        create: [
          {
            journal: 'Journal of Sports Sciences',
            status: 'SUBMITTED',
            date: new Date('2024-10-01'),
          },
          {
            journal: 'Journal of Sports Sciences',
            status: 'REVIEW',
            date: new Date('2024-10-05'),
          },
        ],
      },
    },
  });

  const ur2 = await prisma.paper.create({
    data: {
      userId: user.id,
      title: 'Psychological Resilience in Olympic Athletes',
      authors: 'Green P., Dr. Yolk',
      journal: 'Psychology of Sport and Exercise',
      status: 'UNDER_REVIEW',
      authorRole: 'ORDINARY',
      publicationType: 'JOURNAL',
      history: {
        create: [
          {
            journal: 'Psychology of Sport and Exercise',
            status: 'SUBMITTED',
            date: new Date('2024-11-15'),
          },
        ],
      },
    },
  });

  // 5. Insert In Preparation Papers
  console.log('Seeding In Preparation Papers...');
  await prisma.paper.create({
    data: {
      userId: user.id,
      title: 'The Impact of Sleep Deprivation on Reaction Time in E-Sports',
      status: 'IN_PREPARATION',
      priority: 'HIGH',
      column: 'drafting', // Using lowercase as seen in some enums or strings? Schema says String.
      authors: 'Dr. Yolk',
      publicationType: 'JOURNAL',
    },
  });

  await prisma.paper.create({
    data: {
      userId: user.id,
      title: 'Novel Biomarkers for Overtraining Syndrome',
      status: 'IN_PREPARATION',
      priority: 'MEDIUM',
      column: 'data',
      authors: 'Dr. Yolk, Chen Y.',
      publicationType: 'JOURNAL',
    },
  });

  // 6. Insert Projects
  console.log('Seeding Projects...');
  await prisma.project.create({
    data: {
      userId: user.id,
      name: 'National Key R&D Program: Monitoring Technology for Winter Sports',
      category: 'VERTICAL',
      role: 'LEADER',
      totalFund: 2000000,
      usedFund: 500000,
      source: 'Ministry of Science and Technology',
      startDate: '2023-01-01',
      endDate: '2026-12-31',
      status: 'ACTIVE',
    },
  });

  await prisma.project.create({
    data: {
      userId: user.id,
      name: 'Commercial Collaboration: Smart Shoe Sensor Development',
      category: 'HORIZONTAL',
      role: 'PARTICIPANT',
      totalFund: 500000,
      usedFund: 480000,
      source: 'SportsTech Inc.',
      startDate: '2022-06-01',
      endDate: '2023-12-31',
      status: 'COMPLETED',
    },
  });

  console.log('Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
