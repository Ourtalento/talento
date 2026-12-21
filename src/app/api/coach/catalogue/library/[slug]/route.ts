import { deleteLibraryItem, saveLibraryItem, setLibraryPublished } from "../../../../../../lib/catalogue/admin";
import { body, catalogueTeamError } from "../../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../../lib/coaching";
import { ok } from "../../../../../../lib/http";

type Context = { params: Promise<{ slug: string }> };

/** Edits a Library item. */
export async function PUT(request: Request, { params }: Context) {
  try {
    const coach = await requireCoach();
    const { slug } = await params;
    const item = await saveLibraryItem(coach, await body(request), slug);
    return ok({ slug: item.slug });
  } catch (error) {
    return catalogueTeamError(error);
  }
}

/** Shows or hides an item: { published: boolean }. */
export async function PATCH(request: Request, { params }: Context) {
  try {
    const coach = await requireCoach();
    const { slug } = await params;
    const input = await body(request);
    const item = await setLibraryPublished(coach, slug, input.published === true || input.published === "true");
    return ok({ slug: item.slug, published: item.published });
  } catch (error) {
    return catalogueTeamError(error);
  }
}

/** Deletes an item nobody owns. */
export async function DELETE(_request: Request, { params }: Context) {
  try {
    const coach = await requireCoach();
    const { slug } = await params;
    await deleteLibraryItem(coach, slug);
    return ok({ deleted: true });
  } catch (error) {
    return catalogueTeamError(error);
  }
}
