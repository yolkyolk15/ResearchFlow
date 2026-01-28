import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import axios from 'axios';

const prisma = new PrismaClient();

export const lookupJournal = async (req: Request, res: Response) => {
  const { name, issn } = req.query;

  try {
    if (!name && !issn) {
      return res.status(400).json({ message: 'Name or ISSN is required' });
    }

    let journal = null;

    // 1. Try local database first
    if (issn) {
      journal = await prisma.journal.findFirst({
        where: { issn: issn as string },
      });
    }

    if (!journal && name) {
      // Try exact match
      journal = await prisma.journal.findUnique({
        where: { name: name as string },
      });

      if (!journal) {
        // Try fuzzy match in local DB
        journal = await prisma.journal.findFirst({
          where: {
            name: {
              contains: name as string,
            },
          },
        });
      }
    }

    if (journal) {
      return res.json({ ...journal, source: 'local' });
    }

    // 2. Fallback to OpenAlex API for basic metadata if local fails
    // OpenAlex is a free, open API for scholarly data
    try {
      let openAlexUrl = '';
      if (issn) {
        openAlexUrl = `https://api.openalex.org/venues/issn:${issn}`;
      } else if (name) {
        openAlexUrl = `https://api.openalex.org/venues?filter=display_name.search:${encodeURIComponent(name as string)}`;
      }

      if (openAlexUrl) {
        const response = await axios.get(openAlexUrl);
        const data = response.data;
        
        let venue = null;
        if (issn && data.id) {
          venue = data;
        } else if (data.results && data.results.length > 0) {
          venue = data.results[0];
        }

        if (venue) {
          // Note: OpenAlex doesn't provide JCR/CAS directly, 
          // but we can provide the metadata and a link for the user
          return res.json({
            name: venue.display_name,
            issn: venue.issn?.[0] || '',
            impactFactor: null, // OpenAlex has metrics but not JIF
            jcrQuartile: null,
            casQuartile: null,
            source: 'openalex',
            externalUrl: `https://www.letpub.com.cn/index.php?page=journalapp&view=search&searchname=${encodeURIComponent(venue.display_name)}`
          });
        }
      }
    } catch (apiError) {
      console.error('External API error:', apiError);
    }

    return res.status(404).json({ message: 'Journal not found' });
  } catch (error) {
    console.error('Error looking up journal:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};
