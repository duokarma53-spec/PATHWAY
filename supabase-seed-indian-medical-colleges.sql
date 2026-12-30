-- ==============================================================================
-- SAFE, IDEMPOTENT SEED: Indian Medical Colleges & AIIMS Campuses
-- Purpose: Populates Domestic (India) Medical/MBBS institutions in public.universities
--          for the Pathway counselling wizard (Science -> Medical -> Domestic).
-- Safety:  Uses INSERT ... SELECT ... WHERE NOT EXISTS so existing production rows
--          are NEVER modified, duplicated, or overwritten.
-- ==============================================================================

BEGIN;

WITH seed_institutions (name, country, city, popular_courses, partner_status) AS (
  VALUES
    -- Reference list of AIIMS campuses (verify current admission/recognition details on official NMC/institution portals)
    ('All India Institute of Medical Sciences (AIIMS), New Delhi', 'India', 'New Delhi, Delhi', ARRAY['MBBS', 'MD/MS', 'BSc Nursing'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Jodhpur', 'India', 'Jodhpur, Rajasthan', ARRAY['MBBS', 'MD/MS', 'BSc Nursing'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Bhopal', 'India', 'Bhopal, Madhya Pradesh', ARRAY['MBBS', 'MD/MS', 'BSc Nursing'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Bhubaneswar', 'India', 'Bhubaneswar, Odisha', ARRAY['MBBS', 'MD/MS', 'BSc Nursing'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Patna', 'India', 'Patna, Bihar', ARRAY['MBBS', 'MD/MS', 'BSc Nursing'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Raipur', 'India', 'Raipur, Chhattisgarh', ARRAY['MBBS', 'MD/MS', 'BSc Nursing'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Rishikesh', 'India', 'Rishikesh, Uttarakhand', ARRAY['MBBS', 'MD/MS', 'BSc Nursing'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Nagpur', 'India', 'Nagpur, Maharashtra', ARRAY['MBBS', 'MD/MS'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Rajkot', 'India', 'Rajkot, Gujarat', ARRAY['MBBS'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Mangalagiri', 'India', 'Mangalagiri, Andhra Pradesh', ARRAY['MBBS', 'MD/MS'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Gorakhpur', 'India', 'Gorakhpur, Uttar Pradesh', ARRAY['MBBS'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Bathinda', 'India', 'Bathinda, Punjab', ARRAY['MBBS'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Kalyani', 'India', 'Kalyani, West Bengal', ARRAY['MBBS'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Deoghar', 'India', 'Deoghar, Jharkhand', ARRAY['MBBS'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Bilaspur', 'India', 'Bilaspur, Himachal Pradesh', ARRAY['MBBS'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Guwahati', 'India', 'Guwahati, Assam', ARRAY['MBBS'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Madurai', 'India', 'Madurai, Tamil Nadu', ARRAY['MBBS'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Vijaypur', 'India', 'Vijaypur, Jammu & Kashmir', ARRAY['MBBS'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Bibinagar', 'India', 'Bibinagar, Telangana', ARRAY['MBBS'], 'Public / Government'),
    ('All India Institute of Medical Sciences (AIIMS), Raebareli', 'India', 'Raebareli, Uttar Pradesh', ARRAY['MBBS'], 'Public / Government'),

    -- Gujarat & Major Indian Medical Colleges
    ('B. J. Medical College (BJMC), Ahmedabad', 'India', 'Ahmedabad, Gujarat', ARRAY['MBBS', 'MD/MS'], 'Public / Government'),
    ('Government Medical College (GMC), Baroda', 'India', 'Vadodara, Gujarat', ARRAY['MBBS', 'MD/MS'], 'Public / Government'),
    ('Government Medical College (GMC), Surat', 'India', 'Surat, Gujarat', ARRAY['MBBS', 'MD/MS'], 'Public / Government'),
    ('Smt. NHL Municipal Medical College, Ahmedabad', 'India', 'Ahmedabad, Gujarat', ARRAY['MBBS', 'MD/MS'], 'Public / Municipal'),
    ('Christian Medical College (CMC), Vellore', 'India', 'Vellore, Tamil Nadu', ARRAY['MBBS', 'MD/MS', 'BSc Nursing'], 'Private / Deemed'),
    ('Armed Forces Medical College (AFMC), Pune', 'India', 'Pune, Maharashtra', ARRAY['MBBS', 'MD/MS'], 'Public / Government'),
    ('Maulana Azad Medical College (MAMC), New Delhi', 'India', 'New Delhi, Delhi', ARRAY['MBBS', 'MD/MS'], 'Public / Government'),
    ('Jawaharlal Institute of Postgraduate Medical Education and Research (JIPMER), Puducherry', 'India', 'Puducherry', ARRAY['MBBS', 'MD/MS', 'BSc Nursing'], 'Public / Government'),
    ('King George''s Medical University (KGMU), Lucknow', 'India', 'Lucknow, Uttar Pradesh', ARRAY['MBBS', 'MD/MS'], 'Public / Government'),
    ('Kasturba Medical College (KMC), Manipal', 'India', 'Manipal, Karnataka', ARRAY['MBBS', 'MD/MS'], 'Private / Deemed'),
    ('Grant Government Medical College (GGMC), Mumbai', 'India', 'Mumbai, Maharashtra', ARRAY['MBBS', 'MD/MS'], 'Public / Government'),
    ('Seth Gordhandas Sunderdas Medical College (KEM), Mumbai', 'India', 'Mumbai, Maharashtra', ARRAY['MBBS', 'MD/MS'], 'Public / Municipal'),
    ('Madras Medical College (MMC), Chennai', 'India', 'Chennai, Tamil Nadu', ARRAY['MBBS', 'MD/MS'], 'Public / Government'),
    ('St. John''s Medical College, Bengaluru', 'India', 'Bengaluru, Karnataka', ARRAY['MBBS', 'MD/MS'], 'Private'),
    ('Institute of Medical Sciences, Banaras Hindu University (IMS-BHU), Varanasi', 'India', 'Varanasi, Uttar Pradesh', ARRAY['MBBS', 'MD/MS'], 'Public / Central'),
    ('Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh', 'India', 'Chandigarh', ARRAY['MD/MS', 'BSc Nursing'], 'Public / Government')
)
INSERT INTO public.universities (name, country, city, popular_courses, partner_status)
SELECT s.name, s.country, s.city, s.popular_courses, s.partner_status
FROM seed_institutions s
WHERE NOT EXISTS (
  SELECT 1
  FROM public.universities u
  WHERE lower(trim(u.name)) = lower(trim(s.name))
    AND lower(trim(u.country)) = lower(trim(s.country))
);

COMMIT;
