import AboutMe from '@/app/src/sections/about_me';
import AdminOnlyCamera from '@/app/src/sections/admin_only_camera';
import Experience from '@/app/src/sections/experience';
import Projects from '@/app/src/sections/projects';
import Technologies from '@/app/src/sections/technologies';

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

export default async function View({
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
                    page = <AboutMe />;
                    break;
                case 'experience': 
                    page = <Experience />;
                    break;
                case 'technologies': 
                    page = <Technologies />;
                    break;
                case 'projects': 
                    page = <Projects />;
                    break;
                case 'camera': 
                    page = <AdminOnlyCamera />;
                    break;
                default:
                    break;
            }
        default:
            break;
    }

    return <main>{page}</main>;
}