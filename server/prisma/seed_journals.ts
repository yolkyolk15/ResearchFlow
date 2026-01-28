import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const journals = [
    {
      name: 'Nature',
      issn: '0028-0836',
      impactFactor: 64.8,
      jcrQuartile: 'Q1',
      casQuartile: '1区',
    },
    {
      name: 'Science',
      issn: '0036-8075',
      impactFactor: 56.9,
      jcrQuartile: 'Q1',
      casQuartile: '1区',
    },
    {
      name: 'Cell',
      issn: '0092-8674',
      impactFactor: 64.5,
      jcrQuartile: 'Q1',
      casQuartile: '1区',
    },
    {
      name: 'IEEE Transactions on Pattern Analysis and Machine Intelligence',
      issn: '0162-8828',
      impactFactor: 23.6,
      jcrQuartile: 'Q1',
      casQuartile: '1区',
    },
    {
      name: 'Advanced Materials',
      issn: '0935-9648',
      impactFactor: 29.4,
      jcrQuartile: 'Q1',
      casQuartile: '1区',
    },
    {
      name: 'Journal of the American Chemical Society',
      issn: '0002-7863',
      impactFactor: 15.0,
      jcrQuartile: 'Q1',
      casQuartile: '1区',
    },
    {
      name: 'Bioinformatics',
      issn: '1367-4803',
      impactFactor: 5.8,
      jcrQuartile: 'Q1',
      casQuartile: '2区',
    },
    {
      name: 'Nucleic Acids Research',
      issn: '0305-1048',
      impactFactor: 16.6,
      jcrQuartile: 'Q1',
      casQuartile: '1区',
    },
    {
      name: 'IEEE Transactions on Software Engineering',
      issn: '0098-5589',
      impactFactor: 6.5,
      jcrQuartile: 'Q1',
      casQuartile: '1区',
    },
    {
      name: 'ACM Computing Surveys',
      issn: '0360-0300',
      impactFactor: 19.0,
      jcrQuartile: 'Q1',
      casQuartile: '1区',
    },
  ];

  for (const journal of journals) {
    await prisma.journal.upsert({
      where: { name: journal.name },
      update: journal,
      create: journal,
    });
  }

  console.log('Seed completed: Journals added.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
