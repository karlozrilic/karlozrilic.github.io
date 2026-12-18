import AboutMeEdit from "@/app/src/pages/about_me_edit";
import ExperienceEdit from "@/app/src/pages/experience_edit";
import ProjectsEdit from "@/app/src/pages/projects_edit";
import TechnologiesEdit from "@/app/src/pages/technologies_edit";
import { readdirSync } from "node:fs";
import { join } from "node:path";

// runs at build time, so a new file shows up after the next publish
function listImages(folder: string) {
    return readdirSync(join(process.cwd(), 'public', 'images', folder)).filter(file => /\.(svg|png)$/.test(file)).sort();
}

export function generateStaticParams() {
    return [
        { product: 'portfolio', section: 'about-me' },
        { product: 'portfolio', section: 'experience' },
        { product: 'portfolio', section: 'technologies' },
        { product: 'portfolio', section: 'projects' },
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
                    page = <TechnologiesEdit adminOnly={true} images={listImages('icons')} />;
                    break;
                case 'projects':
                    // stored without the extension, and the same logo can be there as svg and png
                    // projects are stored without an extension and shown as .svg
                    page = <ProjectsEdit adminOnly={true} images={listImages('projects').filter(file => file.endsWith('.svg')).map(file => file.slice(0, -4))} />;
                    break;
                default:
                    break;
            }
        default:
            break;
    }

    return page;
}