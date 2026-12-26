import AboutMeEdit from "@/app/src/pages/about_me_edit";
import CameraEdit from "@/app/src/pages/camera_edit";
import ExperienceEdit from "@/app/src/pages/experience_edit";
import ProjectsEdit from "@/app/src/pages/projects_edit";
import TechnologiesEdit from "@/app/src/pages/technologies_edit";

export function generateStaticParams() {
    return [
        { product: 'portfolio', section: 'about-me' },
        { product: 'portfolio', section: 'experience' },
        { product: 'portfolio', section: 'technologies' },
        { product: 'portfolio', section: 'projects' },
        { product: 'portfolio', section: 'camera' },
        { product: 'banana', section: '' },
        { product: 'imposter', section: '' },
    ];
}

export default async function Page({
    params,
}: {
    params: Promise<{ product: string, section: string }>
}) {
    const { product, section } = await params;

    let page = <></>;

    switch (product) {
        case 'portfolio':
            switch (section) {
                case 'about-me': 
                    page = <AboutMeEdit adminOnly={true} />;
                    break;
                case 'experience': 
                    page = <ExperienceEdit adminOnly={true} />;
                    break;
                case 'technologies':
                    page = <TechnologiesEdit adminOnly={true} />;
                    break;
                case 'projects':
                    // stored without the extension, and the same logo can be there as svg and png
                    page = <ProjectsEdit adminOnly={true} />;
                    break;
                case 'camera':
                    page = <CameraEdit adminOnly={true} />;
                    break;
                default:
                    break;
            }
        default:
            break;
    }

    return page;
}