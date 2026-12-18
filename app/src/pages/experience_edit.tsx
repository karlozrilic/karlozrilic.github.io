'use client'

import { useSelector } from 'react-redux';
import { AppDispatch, RootState } from '@/app/src/store/store';
import { fetchExperiences } from '@/app/src/store/slices/experienceSlice';
import EditList from '@/app/src/components/custom/edit_list';
import ExperiencePanel from '@/app/src/components/custom/experience_edit';
import { Experience } from '@/app/src/types/experience/experience';

const load = (dispatch: AppDispatch) => dispatch(fetchExperiences()).unwrap();

const year = (date: string) => new Date(date).getFullYear();

const createDraft = (id: string): Experience => ({
    id,
    job_title: '',
    company_name: '',
    city: '',
    country: '',
    work_model: 'on-site',
    start_date: new Date(new Date().setHours(0, 0, 0, 0)).toISOString(),
    end_date: null,
    jsonBlocks: [],
    content: '',
    markdown: '',
    updated: '',
    show: true,
});

export default function ExperienceEdit({ adminOnly }: { adminOnly?: boolean }) {
    const experiences = useSelector((state: RootState) => state.experiences.data);

    return (
        <EditList
            adminOnly={adminOnly}
            noun='experience'
            label='Experiences'
            items={experiences}
            load={load}
            createDraft={createDraft}
            describe={(experience) => ({
                title: experience.company_name,
                details: `${year(experience.start_date)} - ${experience.end_date ? year(experience.end_date) : 'now'}${experience.show ? '' : ', hidden'}`,
            })}
            renderPanel={(props) => <ExperiencePanel {...props} />}
        />
    );
}
